// frontend/src/pages/FactoryStock.js
import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Tabs,
  Tab,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  InputAdornment,
  IconButton,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControlLabel,
  Switch,
  Menu,
  MenuItem,
  Grid,
  Card,
  CardContent,
  Tooltip,
  Alert,
  Snackbar,
  LinearProgress,
  Chip,
} from '@mui/material';
import {
  Search as SearchIcon,
  Sort as SortIcon,
  History as HistoryIcon,
  Edit as EditIcon,
  Close as CloseIcon,
  Refresh as RefreshIcon,
  Download as DownloadIcon,
} from '@mui/icons-material';
import api from '../services/api';

const getProductLabel = (item) => item?.name_tamil || item?.product_name || '';
const getProductSortName = (item) => item?.name_english || item?.product_name || item?.name_tamil || '';

function FactoryStock() {
  const [tabValue, setTabValue] = useState(0);
  const [stock, setStock] = useState([]);
  const [filteredStock, setFilteredStock] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [sortBy, setSortBy] = useState('quantity');
  const [sortOrder, setSortOrder] = useState('asc');
  const [anchorEl, setAnchorEl] = useState(null);
  const [historyDialog, setHistoryDialog] = useState({ open: false, product: null, history: [] });
  const [adjustDialog, setAdjustDialog] = useState({ open: false, item: null });
  const [adjustForm, setAdjustForm] = useState({ newQuantity: 0, reason: '' });
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

  useEffect(() => {
    fetchStock();
  }, [tabValue]);

  useEffect(() => {
    processStock();
  }, [stock, searchTerm, showInactive, sortBy, sortOrder]);

  const fetchStock = async () => {
    setLoading(true);
    try {
      const factory = tabValue === 0 ? 'R' : 'S';
      const response = await api.getFactoryStockDetails(factory);
      setStock(response.data);
    } catch (error) {
      console.error('Error fetching stock:', error);
      showSnackbar('Error fetching stock data', 'error');
    } finally {
      setLoading(false);
    }
  };

  const showSnackbar = (message, severity) => {
    setSnackbar({ open: true, message, severity });
  };

  // const filterAndSortStock = () => {
  //   let filtered = [...stock];

  //   if (searchTerm) {
  //     filtered = filtered.filter(item =>
  //       item.product_name?.toLowerCase().includes(searchTerm.toLowerCase())
  //     );
  //   }

  //   if (!showInactive) {
  //     filtered = filtered.filter(item => item.is_active || (item.quantity || 0) > 0);
  //   }

  //   filtered.sort((a, b) => {
  //     if (sortBy === 'quantity') {
  //       return sortOrder === 'asc' 
  //         ? (a.quantity || 0) - (b.quantity || 0)
  //         : (b.quantity || 0) - (a.quantity || 0);
  //     } else {
  //       return sortOrder === 'asc'
  //         ? (a.product_name || '').localeCompare(b.product_name || '')
  //         : (b.product_name || '').localeCompare(a.product_name || '');
  //     }
  //   });

  //   setFilteredStock(filtered);
  // };

  const collator = new Intl.Collator(['ta-IN', 'en-IN'], {
    numeric: true,
    sensitivity: 'base',
    ignorePunctuation: true,
  });

  // 1. FILTER
  const filterStock = (data) => {
    let result = [...data];

    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      result = result.filter(item =>
        [item.product_name, item.name_tamil, item.name_english]
          .filter(Boolean)
          .some((value) => value.toLowerCase().includes(term))
      );
    }

    if (!showInactive) {
      result = result.filter(item =>
        item.is_active || (item.quantity || 0) > 0
      );
    }

    return result;
  };

  // 2. SORT
  const sortStock = (data) => {
    return [...data].sort((a, b) => {
      if (sortBy === 'quantity') {
        const quantitySort = sortOrder === 'asc'
          ? (a.quantity || 0) - (b.quantity || 0)
          : (b.quantity || 0) - (a.quantity || 0);
        if (quantitySort !== 0) return quantitySort;
        return collator.compare(getProductSortName(a), getProductSortName(b));
      }

      return sortOrder === 'asc'
        ? collator.compare(getProductSortName(a), getProductSortName(b))
        : collator.compare(getProductSortName(b), getProductSortName(a));
    });
  };

  // FINAL PIPELINE
  const processStock = () => {
    const filtered = filterStock(stock);
    const sorted = sortStock(filtered);

    setFilteredStock(sorted);
  };

  const fetchProductHistory = async (productId) => {
    try {
      const factory = tabValue === 0 ? 'R' : 'S';
      const response = await api.getProductHistory(productId, factory);
      setHistoryDialog(prev => ({ ...prev, history: response.data }));
    } catch (error) {
      console.error('Error fetching history:', error);
      showSnackbar('Error fetching history', 'error');
    }
  };

  const handleViewHistory = (item) => {
    setHistoryDialog({ open: true, product: item, history: [] });
    fetchProductHistory(item.product_id);
  };

  const handleAdjustStock = async () => {
    if (!adjustForm.reason) {
      showSnackbar('Please provide a reason for adjustment', 'warning');
      return;
    }

    try {
      if (adjustDialog.item?.id) {
        await api.adjustStock(adjustDialog.item.id, {
          newQuantity: adjustForm.newQuantity,
          reason: adjustForm.reason
        });
      } else {
        await api.createStock({
          product_id: adjustDialog.item.product_id,
          factory: adjustDialog.item.factory,
          quantity: adjustForm.newQuantity,
          reason: adjustForm.reason
        });
      }
      
      showSnackbar('Stock adjusted successfully', 'success');
      setAdjustDialog({ open: false, item: null });
      setAdjustForm({ newQuantity: 0, reason: '' });
      fetchStock();
      api.recalculateShortages();
    } catch (error) {
      showSnackbar(error.response?.data?.error || 'Error adjusting stock', 'error');
    }
  };

  const getStockColor = (quantity) => {
    if (quantity <= 100) return '#ffcccc';
    if (quantity <= 200) return '#fff3cd';
    return '#d4edda';
  };

  const getStockStatus = (quantity) => {
    if (quantity <= 100) return { label: 'Low', color: 'error' };
    if (quantity <= 200) return { label: 'Medium', color: 'warning' };
    return { label: 'Good', color: 'success' };
  };

  const exportCurrentView = async () => {
    const factory = tabValue === 0 ? 'R' : 'S';
    try {
      const { default: ExcelJS } = await import('exceljs');
      const book = new ExcelJS.Workbook();
      const sheet = book.addWorksheet(`${factory} Factory Stock`);
      sheet.columns = [{ header: 'Product', key: 'product', width: 42 }, { header: 'Current Stock', key: 'stock', width: 18 }];
      filteredStock.forEach((item) => sheet.addRow({
        product: getProductLabel(item) || item.product_name || '',
        stock: Number(item.quantity) || 0,
      }));
      sheet.getRow(1).height = 28;
      sheet.getRow(1).eachCell((cell) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF17365D' } };
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        cell.alignment = { vertical: 'middle' };
      });
      sheet.getColumn(2).numFmt = '#,##0';
      sheet.getColumn(2).alignment = { horizontal: 'right' };
      sheet.autoFilter = { from: 'A1', to: `B${Math.max(sheet.rowCount, 1)}` };
      sheet.views = [{ state: 'frozen', ySplit: 1 }];
      const blob = new Blob([await book.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `factory-stock-${factory}-${new Date().toISOString().slice(0, 10)}.xlsx`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showSnackbar(`Factory ${factory} stock exported`, 'success');
    } catch (err) {
      showSnackbar('Error exporting stock spreadsheet', 'error');
    }
  };

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Factory Stock Management
      </Typography>

      <Paper sx={{ mb: 3 }}>
        <Tabs value={tabValue} onChange={(e, v) => setTabValue(v)}>
          <Tab label="R Factory" />
          <Tab label="S Factory" />
        </Tabs>
      </Paper>

      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} md={4}>
          <TextField
            fullWidth
            size="small"
            placeholder="Search products..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon />
                </InputAdornment>
              ),
            }}
          />
        </Grid>
        <Grid item xs={6} md={2}>
          <FormControlLabel
            control={
              <Switch
                checked={showInactive}
                onChange={(e) => setShowInactive(e.target.checked)}
              />
            }
            label="Show Inactive"
          />
        </Grid>
        <Grid item xs={6} md={3}>
          <Button
            variant="outlined"
            startIcon={<SortIcon />}
            onClick={(e) => setAnchorEl(e.currentTarget)}
            fullWidth
          >
            Sort by {sortBy} ({sortOrder === 'asc' ? '↑' : '↓'})
          </Button>
          <Menu
            anchorEl={anchorEl}
            open={Boolean(anchorEl)}
            onClose={() => setAnchorEl(null)}
          >
            <MenuItem onClick={() => { setSortBy('quantity'); setSortOrder('asc'); setAnchorEl(null); }}>
              Quantity (Low to High)
            </MenuItem>
            <MenuItem onClick={() => { setSortBy('quantity'); setSortOrder('desc'); setAnchorEl(null); }}>
              Quantity (High to Low)
            </MenuItem>
            <MenuItem onClick={() => { setSortBy('name'); setSortOrder('asc'); setAnchorEl(null); }}>
              Name (A to Z)
            </MenuItem>
            <MenuItem onClick={() => { setSortBy('name'); setSortOrder('desc'); setAnchorEl(null); }}>
              Name (Z to A)
            </MenuItem>
          </Menu>
        </Grid>
        <Grid item xs={12} md={3}>
          <Button
            variant="outlined"
            startIcon={<DownloadIcon />}
            onClick={exportCurrentView}
            fullWidth
            sx={{ mb: 1 }}
          >
            Export Excel
          </Button>
        </Grid>
        <Grid item xs={12} md={3}>
          <Button
            variant="outlined"
            startIcon={<RefreshIcon />}
            onClick={fetchStock}
            fullWidth
          >
            Refresh
          </Button>
        </Grid>
      </Grid>

      {loading && <LinearProgress sx={{ mb: 2 }} />}

      <TableContainer component={Paper} id={`factory-stock-table-${tabValue === 0 ? 'R' : 'S'}`} sx={{ maxHeight: '72vh' }}>
        <Table stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell>Product</TableCell>
              <TableCell align="right">Current Stock</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Last Production</TableCell>
              <TableCell>Last Delivery</TableCell>
              <TableCell align="center">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredStock.map((item) => {
              const status = getStockStatus(item.quantity || 0);
              return (
                <TableRow 
                  key={`${tabValue === 0 ? 'R' : 'S'}-${item.product_id}`}
                  sx={{ 
                    // backgroundColor: getStockColor(item.quantity || 0),
                    '&:hover': { backgroundColor: 'rgba(0, 0, 0, 0.04)' }
                  }}
                >
                  <TableCell>
                    <Box>
                      <Typography variant="body1">{getProductLabel(item) || item.product_name}</Typography>
                      {!item.is_active && (
                        <Typography variant="caption" sx={{ mt: 0.5, display: 'block', color: '#616161', fontWeight: 700 }}>
                          Inactive
                        </Typography>
                      )}
                      {item.bag_name && (
                        <Typography variant="caption" display="block" color="textSecondary">
                          {/* Uses: {item.bag_name} */}
                        </Typography>
                      )}
                    </Box>
                  </TableCell>
                  <TableCell align="right">
                    <Typography variant="h6" color={status.color === 'error' ? 'error' : 'inherit'}>
                      {item.quantity || 0}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography sx={{ color: status.color === 'error' ? '#d32f2f' : status.color === 'warning' ? '#ed6c02' : '#2e7d32', fontWeight: 700 }}>
                      {status.label}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    {item.last_production_date 
                      ? new Date(item.last_production_date).toLocaleString()
                      : 'Never'
                    }
                  </TableCell>
                  <TableCell>
                    {item.last_delivery_date
                      ? new Date(item.last_delivery_date).toLocaleString()
                      : 'Never'
                    }
                  </TableCell>
                  <TableCell align="center">
                    <Tooltip title="View History">
                      <IconButton size="small" onClick={() => handleViewHistory(item)}>
                        <HistoryIcon />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Adjust Stock">
                      <IconButton 
                        size="small" 
                        onClick={() => setAdjustDialog({ open: true, item })}
                        sx={{ ml: 1 }}
                      >
                        <EditIcon />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              );
            })}
            {filteredStock.length === 0 && !loading && (
              <TableRow>
                <TableCell colSpan={6} align="center">
                  <Typography variant="body1" color="textSecondary" py={3}>
                    No stock items found
                  </Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* History Dialog */}
      <Dialog 
        open={historyDialog.open} 
        onClose={() => setHistoryDialog({ open: false, product: null, history: [] })}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          <Box display="flex" alignItems="center" justifyContent="space-between">
            <Typography variant="h6">
              History: {historyDialog.product?.product_name}
            </Typography>
            <IconButton onClick={() => setHistoryDialog({ open: false, product: null, history: [] })}>
              <CloseIcon />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Date/Time</TableCell>
                  <TableCell>Type</TableCell>
                  <TableCell align="right">Quantity</TableCell>
                  <TableCell>Reason/Notes</TableCell>
                  <TableCell>By</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {historyDialog.history.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell>{new Date(entry.created_at).toLocaleString()}</TableCell>
                    <TableCell>
                      <Chip 
                        label={entry.type}
                        size="small"
                        color={entry.type === 'production' ? 'success' : entry.type === 'delivery' ? 'info' : 'warning'}
                      />
                    </TableCell>
                    <TableCell align="right">
                      {entry.quantity > 0 ? `+${entry.quantity}` : entry.quantity}
                    </TableCell>
                    <TableCell>{entry.notes || entry.reason || '-'}</TableCell>
                    <TableCell>{entry.created_by || 'system'}</TableCell>
                  </TableRow>
                ))}
                {historyDialog.history.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} align="center">
                      <Typography variant="body2" color="textSecondary" py={2}>
                        No history available
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </DialogContent>
      </Dialog>

      {/* Adjustment Dialog */}
      <Dialog 
        open={adjustDialog.open} 
        onClose={() => setAdjustDialog({ open: false, item: null })}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Adjust Stock</DialogTitle>
        <DialogContent>
          <Box display="flex" flexDirection="column" gap={2} mt={1}>
            <Alert severity="info">
              Current quantity: <strong>{adjustDialog.item?.quantity || 0}</strong>
            </Alert>
            <TextField
              label="New Quantity"
              type="number"
              value={adjustForm.newQuantity}
              onChange={(e) => setAdjustForm({ ...adjustForm, newQuantity: parseInt(e.target.value) || 0 })}
              fullWidth
              autoFocus
              inputProps={{ min: 0 }}
            />
            <TextField
              label="Reason for adjustment"
              value={adjustForm.reason}
              onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}
              fullWidth
              multiline
              rows={3}
              required
              placeholder="e.g., Manual count correction, Damaged goods, etc."
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAdjustDialog({ open: false, item: null })}>Cancel</Button>
          <Button 
            onClick={handleAdjustStock} 
            variant="contained"
            disabled={!adjustForm.reason}
          >
            Save Adjustment
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={3000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
      >
        <Alert severity={snackbar.severity} sx={{ width: '100%' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}

export default FactoryStock;
