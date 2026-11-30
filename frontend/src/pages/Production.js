import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Grid,
  IconButton,
  LinearProgress,
  Paper,
  Snackbar,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  Refresh as RefreshIcon,
  Save as SaveIcon,
} from '@mui/icons-material';
import api from '../services/api';

const createRow = (id) => ({
  rowId: id,
  product: null,
  searchText: '',
  produced: '',
  delivered: '',
  notes: '',
});

const getProductLabel = (product) => product?.name_tamil || product?.name || '';

function Production() {
  const [tabValue, setTabValue] = useState(0);
  const [products, setProducts] = useState([]);
  const [todayEntries, setTodayEntries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [validationErrors, setValidationErrors] = useState([]);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const [stockData, setStockData] = useState({});
  const [bagStock, setBagStock] = useState({});
  const [entryRows, setEntryRows] = useState([createRow(1), createRow(2)]);
  const nextRowId = useRef(3);
  const rowRefs = useRef({});

  useEffect(() => {
    fetchProducts();
    fetchTodayEntries();
    fetchStockData();
    fetchBagStock();
    setEntryRows([createRow(1), createRow(2)]);
    nextRowId.current = 3;
  }, [tabValue]);

  const activeRows = useMemo(
    () => entryRows.filter((row) => row.product || row.produced || row.delivered || row.notes),
    [entryRows]
  );

  useEffect(() => {
    validateEntries();
  }, [activeRows, stockData, bagStock]);

  const showSnackbar = (message, severity) => setSnackbar({ open: true, message, severity });

  const fetchProducts = async () => {
    try {
      const response = await api.getProducts();
      setProducts(response.data || []);
    } catch (error) {
      showSnackbar('Error fetching products', 'error');
    }
  };

  const fetchTodayEntries = async () => {
    setLoading(true);
    try {
      const factory = tabValue === 0 ? 'R' : 'S';
      const response = await api.getTodayProduction(factory);
      setTodayEntries(response.data || []);
    } catch (error) {
      showSnackbar('Error fetching today\'s entries', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchStockData = async () => {
    try {
      const factory = tabValue === 0 ? 'R' : 'S';
      const response = await api.getFactoryStock(factory);
      const stockMap = {};
      (response.data || []).forEach((item) => {
        stockMap[item.product_id] = item.quantity;
      });
      setStockData(stockMap);
    } catch (error) {
      console.error(error);
    }
  };

  const fetchBagStock = async () => {
    try {
      const response = await api.getBagStock();
      const bagMap = {};
      (response.data || []).forEach((item) => {
        bagMap[item.product_id] = item.quantity;
      });
      setBagStock(bagMap);
    } catch (error) {
      console.error(error);
    }
  };

  const ensureTrailingRows = (rows) => {
    const trailingBlankRows = [...rows].reverse().findIndex((row) => row.product || row.produced || row.delivered || row.notes);
    const blanksAtEnd = trailingBlankRows === -1 ? rows.length : trailingBlankRows;
    const nextRows = [...rows];
    while (blanksAtEnd === 0 || nextRows.slice(-2).some((row) => row.product || row.produced || row.delivered || row.notes)) {
      nextRows.push(createRow(nextRowId.current));
      nextRowId.current += 1;
      if (nextRows.slice(-2).every((row) => !row.product && !row.produced && !row.delivered && !row.notes)) {
        break;
      }
    }
    return nextRows;
  };

  const updateRow = (rowId, changes) => {
    setEntryRows((prev) => ensureTrailingRows(prev.map((row) => (row.rowId === rowId ? { ...row, ...changes } : row))));
  };

  const removeRow = (rowId) => {
    setEntryRows((prev) => {
      const remaining = prev.filter((row) => row.rowId !== rowId);
      return ensureTrailingRows(remaining.length ? remaining : [createRow(nextRowId.current++)]);
    });
  };

  const focusField = (rowId, field) => {
    const ref = rowRefs.current[`${rowId}-${field}`];
    if (ref && typeof ref.focus === 'function') ref.focus();
  };

  const handleLineEnter = (event, row, field) => {
    if (event.key !== 'Enter') return;

    if (field === 'product') {
      if (!row.product) return;
      event.preventDefault();
      focusField(row.rowId, 'produced');
      return;
    }
    event.preventDefault();
    if (field === 'produced') {
      focusField(row.rowId, 'delivered');
      return;
    }
    if (field === 'delivered') {
      focusField(row.rowId, 'notes');
      return;
    }

    const rowIndex = entryRows.findIndex((item) => item.rowId === row.rowId);
    const nextRow = entryRows[rowIndex + 1];
    if (!nextRow) {
      setEntryRows((prev) => ensureTrailingRows(prev));
      setTimeout(() => focusField(entryRows[rowIndex + 1]?.rowId || nextRowId.current - 1, 'product'), 0);
      return;
    }
    focusField(nextRow.rowId, 'product');
  };

  const validateEntries = () => {
    const errors = [];

    activeRows.forEach((row) => {
      if (!row.product) {
        errors.push('Choose a product for each filled line');
        return;
      }

      const produced = Number(row.produced || 0);
      const delivered = Number(row.delivered || 0);

      if (produced < 0 || delivered < 0) {
        errors.push(`${getProductLabel(row.product)}: quantities cannot be negative`);
      }

      const currentStock = stockData[row.product.id] || 0;
      const stockAfterProduction = currentStock + produced;
      if (delivered > stockAfterProduction) {
        errors.push(`${getProductLabel(row.product)}: delivery exceeds available stock`);
      }

      if (produced > 0 && row.product.bag_type_id) {
        const availableBags = bagStock[row.product.id] || 0;
        if (availableBags < produced) {
          errors.push(`${getProductLabel(row.product)}: insufficient bags`);
        }
      }
    });

    setValidationErrors(errors);
    return errors.length === 0;
  };

  const handleSubmit = async () => {
    const entries = activeRows
      .filter((row) => row.product)
      .map((row) => ({
        product_id: row.product.id,
        produced: Number(row.produced || 0),
        delivered: Number(row.delivered || 0),
        notes: row.notes || '',
      }))
      .filter((row) => row.produced > 0 || row.delivered > 0 || row.notes);

    if (entries.length === 0) {
      showSnackbar('Enter at least one production line', 'warning');
      return;
    }

    if (!validateEntries()) return;

    try {
      const factory = tabValue === 0 ? 'R' : 'S';
      await api.addProductionEntry(factory, { entries });
      showSnackbar('Production entries saved successfully', 'success');
      setEntryRows([createRow(1), createRow(2)]);
      nextRowId.current = 3;
      fetchTodayEntries();
      fetchStockData();
      fetchBagStock();
      api.recalculateShortages();
    } catch (error) {
      showSnackbar(error.response?.data?.error || 'Error saving production', 'error');
    }
  };

  const handleDeleteEntry = async (entryId) => {
    if (!window.confirm('Delete this entry? This will reverse stock changes.')) return;
    try {
      await api.deleteProductionEntry(entryId);
      showSnackbar('Entry deleted successfully', 'success');
      fetchTodayEntries();
      fetchStockData();
      fetchBagStock();
      api.recalculateShortages();
    } catch (error) {
      showSnackbar(error.response?.data?.error || 'Error deleting entry', 'error');
    }
  };

  return (
    <Box>
      <Typography variant="h4" gutterBottom>Production Management</Typography>

      <Paper sx={{ mb: 3 }}>
        <Tabs value={tabValue} onChange={(_, value) => setTabValue(value)}>
          <Tab label="R Factory" />
          <Tab label="S Factory" />
        </Tabs>
      </Paper>

      <Grid container spacing={3}>
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                <Typography variant="h6">New Production Entry</Typography>
                <Button startIcon={<AddIcon />} onClick={() => setEntryRows((prev) => ensureTrailingRows([...prev, createRow(nextRowId.current++)]))}>
                  Add Line
                </Button>
              </Box>

              <TableContainer component={Paper} variant="outlined" sx={{ mb: 2 }}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell width="36%">Product</TableCell>
                      <TableCell align="right">Stock</TableCell>
                      <TableCell align="right">Produced</TableCell>
                      <TableCell align="right">Delivered</TableCell>
                      <TableCell>Notes</TableCell>
                      <TableCell align="center">Remove</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {entryRows.map((row) => (
                      <TableRow key={row.rowId}>
                        <TableCell>
                          <Autocomplete
                            options={products}
                            value={row.product}
                            inputValue={row.searchText}
                            onInputChange={(_, value) => updateRow(row.rowId, { searchText: value })}
                            onChange={(_, value) => {
                              updateRow(row.rowId, { product: value, searchText: value ? getProductLabel(value) : '' });
                              if (value) setTimeout(() => focusField(row.rowId, 'produced'), 0);
                            }}
                            getOptionLabel={getProductLabel}
                            filterOptions={(options, state) => {
                              const term = state.inputValue.toLowerCase();
                              return options.filter((option) =>
                                [option.name, option.name_tamil, option.name_english, option.keywords]
                                  .filter(Boolean)
                                  .some((value) => value.toLowerCase().includes(term))
                              );
                            }}
                            renderInput={(params) => (
                              <TextField
                                {...params}
                                size="small"
                                placeholder="Type product name"
                                inputRef={(node) => { rowRefs.current[`${row.rowId}-product`] = node; }}
                                onKeyDown={(event) => handleLineEnter(event, row, 'product')}
                              />
                            )}
                          />
                        </TableCell>
                        <TableCell align="right">
                          <Chip size="small" label={row.product ? (stockData[row.product.id] || 0) : '-'} />
                        </TableCell>
                        <TableCell align="right">
                          <TextField
                            size="small"
                            type="number"
                            value={row.produced}
                            onChange={(e) => updateRow(row.rowId, { produced: e.target.value })}
                            inputRef={(node) => { rowRefs.current[`${row.rowId}-produced`] = node; }}
                            onKeyDown={(event) => handleLineEnter(event, row, 'produced')}
                            inputProps={{ min: 0 }}
                            sx={{ width: 90 }}
                          />
                        </TableCell>
                        <TableCell align="right">
                          <TextField
                            size="small"
                            type="number"
                            value={row.delivered}
                            onChange={(e) => updateRow(row.rowId, { delivered: e.target.value })}
                            inputRef={(node) => { rowRefs.current[`${row.rowId}-delivered`] = node; }}
                            onKeyDown={(event) => handleLineEnter(event, row, 'delivered')}
                            inputProps={{ min: 0 }}
                            sx={{ width: 90 }}
                          />
                        </TableCell>
                        <TableCell>
                          <TextField
                            size="small"
                            fullWidth
                            value={row.notes}
                            onChange={(e) => updateRow(row.rowId, { notes: e.target.value })}
                            inputRef={(node) => { rowRefs.current[`${row.rowId}-notes`] = node; }}
                            onKeyDown={(event) => handleLineEnter(event, row, 'notes')}
                          />
                        </TableCell>
                        <TableCell align="center">
                          <IconButton size="small" color="error" onClick={() => removeRow(row.rowId)}>
                            <DeleteIcon />
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>

              {validationErrors.length > 0 && (
                <Alert severity="error" sx={{ mb: 2 }}>
                  {validationErrors.map((error) => (
                    <Typography key={error} variant="body2">{error}</Typography>
                  ))}
                </Alert>
              )}

              <Box display="flex" justifyContent="flex-end">
                <Button variant="contained" startIcon={<SaveIcon />} onClick={handleSubmit} disabled={validationErrors.length > 0}>
                  Save Production Entry
                </Button>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                <Typography variant="h6">Today's Production Log</Typography>
                <Button startIcon={<RefreshIcon />} onClick={fetchTodayEntries}>Refresh</Button>
              </Box>

              {loading && <LinearProgress sx={{ mb: 2 }} />}

              <TableContainer sx={{ maxHeight: '48vh' }}>
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow>
                      <TableCell>Time</TableCell>
                      <TableCell>Product</TableCell>
                      <TableCell align="right">Produced</TableCell>
                      <TableCell align="right">Delivered</TableCell>
                      <TableCell align="right">Bags Used</TableCell>
                      <TableCell>Notes</TableCell>
                      <TableCell align="center">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {todayEntries.map((entry) => (
                      <TableRow key={entry.id}>
                        <TableCell>{new Date(entry.created_at).toLocaleTimeString()}</TableCell>
                        <TableCell>{entry.product_name}</TableCell>
                        <TableCell align="right"><Chip label={entry.produced_quantity} size="small" color="success" /></TableCell>
                        <TableCell align="right"><Chip label={entry.delivered_quantity} size="small" color="info" /></TableCell>
                        <TableCell align="right">{entry.bags_consumed}</TableCell>
                        <TableCell>{entry.notes || '-'}</TableCell>
                        <TableCell align="center">
                          <Tooltip title="Delete today's entry">
                            <IconButton size="small" color="error" onClick={() => handleDeleteEntry(entry.id)}>
                              <DeleteIcon />
                            </IconButton>
                          </Tooltip>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Snackbar open={snackbar.open} autoHideDuration={3000} onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}>
        <Alert severity={snackbar.severity}>{snackbar.message}</Alert>
      </Snackbar>
    </Box>
  );
}

export default Production;
