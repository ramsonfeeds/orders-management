import React, { useEffect, useMemo, useState } from 'react';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Autocomplete,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  IconButton,
  InputAdornment,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  ExpandMore as ExpandMoreIcon,
  Image as ImageIcon,
  Refresh as RefreshIcon,
  Search as SearchIcon,
} from '@mui/icons-material';
import api from '../services/api';
import { exportElementAsImage } from '../utils/exportImage';

function getStatusMeta(quantity) {
  if (quantity <= 100) return { text: 'Low', color: '#d32f2f', bg: '#ffebee' };
  if (quantity <= 200) return { text: 'Medium', color: '#ed6c02', bg: '#fff3e0' };
  return { text: 'Good', color: '#2e7d32', bg: '#e8f5e9' };
}

function BagStock() {
  const [view, setView] = useState('table');
  const [bagStock, setBagStock] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState('all');
  const [sortBy, setSortBy] = useState('name_asc');

  const [adjustDialog, setAdjustDialog] = useState({ open: false, item: null });
  const [adjustForm, setAdjustForm] = useState({ newQuantity: 0, reason: '' });
  const [bulkDialog, setBulkDialog] = useState({ open: false, itemIds: [], entries: {}, reason: '' });

  const [categoryDialog, setCategoryDialog] = useState({ open: false, edit: null });
  const [categoryForm, setCategoryForm] = useState({ name: '', item_ids: [] });

  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

  useEffect(() => {
    fetchAll();
  }, []);

  const fetchAll = async () => {
    try {
      const [bagsRes, catRes] = await Promise.all([api.getBagStock(), api.getBagCategories()]);
      setBagStock(bagsRes.data || []);
      setCategories(catRes.data || []);
    } catch {
      setSnackbar({ open: true, message: 'Failed to fetch bag stock data', severity: 'error' });
    }
  };

  const filteredStock = useMemo(() => {
    let rows = [...bagStock];

    if (search) {
      const term = search.toLowerCase();
      rows = rows.filter(
        (r) =>
          r.name.toLowerCase().includes(term) ||
          (r.product_name || '').toLowerCase().includes(term) ||
          (r.product_name_tamil || '').toLowerCase().includes(term)
      );
    }

    if (stockFilter === 'low') rows = rows.filter((r) => r.quantity <= 100);
    if (stockFilter === 'medium') rows = rows.filter((r) => r.quantity > 100 && r.quantity <= 200);
    if (stockFilter === 'good') rows = rows.filter((r) => r.quantity > 200);

    if (sortBy === 'name_asc') rows.sort((a, b) => a.name.localeCompare(b.name));
    if (sortBy === 'name_desc') rows.sort((a, b) => b.name.localeCompare(a.name));
    if (sortBy === 'qty_asc') rows.sort((a, b) => (a.quantity || 0) - (b.quantity || 0));
    if (sortBy === 'qty_desc') rows.sort((a, b) => (b.quantity || 0) - (a.quantity || 0));

    return rows;
  }, [bagStock, search, stockFilter, sortBy]);

  const openCategoryDialog = (category = null) => {
    setCategoryDialog({ open: true, edit: category });
    if (category) {
      setCategoryForm({
        name: category.name,
        item_ids: (category.items || []).map((i) => i.id),
      });
    } else {
      setCategoryForm({ name: '', item_ids: [] });
    }
  };

  const saveCategory = async () => {
    try {
      const payload = { name: categoryForm.name, item_ids: categoryForm.item_ids };
      if (categoryDialog.edit) {
        await api.updateBagCategory(categoryDialog.edit.id, payload);
      } else {
        await api.createBagCategory(payload);
      }
      setCategoryDialog({ open: false, edit: null });
      setCategoryForm({ name: '', item_ids: [] });
      fetchAll();
      setSnackbar({ open: true, message: 'Category saved', severity: 'success' });
    } catch (err) {
      setSnackbar({ open: true, message: err.response?.data?.error || 'Category save failed', severity: 'error' });
    }
  };

  const deleteCategory = async (id) => {
    if (!window.confirm('Delete this category?')) return;
    try {
      await api.deleteBagCategory(id);
      fetchAll();
      setSnackbar({ open: true, message: 'Category deleted', severity: 'success' });
    } catch {
      setSnackbar({ open: true, message: 'Delete failed', severity: 'error' });
    }
  };

  const saveAdjust = async () => {
    if (!adjustForm.reason) {
      setSnackbar({ open: true, message: 'Reason is required', severity: 'warning' });
      return;
    }

    try {
      await api.adjustBagStock(adjustDialog.item.id, adjustForm);
      setAdjustDialog({ open: false, item: null });
      setAdjustForm({ newQuantity: 0, reason: '' });
      fetchAll();
      setSnackbar({ open: true, message: 'Bag stock adjusted', severity: 'success' });
    } catch (err) {
      setSnackbar({ open: true, message: err.response?.data?.error || 'Adjustment failed', severity: 'error' });
    }
  };

  const exportAsImage = async (elementId, fileName) => {
    await exportElementAsImage(elementId, fileName);
  };

  const applyBulkInward = async () => {
    if (!bulkDialog.itemIds.length) {
      setSnackbar({ open: true, message: 'Select at least one bag', severity: 'warning' });
      return;
    }

    try {
      await Promise.all(
        bulkDialog.itemIds.map((itemId) => {
          const bag = bagStock.find((entry) => entry.id === itemId);
          const inwardBags = Number(bulkDialog.entries[itemId] || 0);
          return api.adjustBagStock(itemId, {
            newQuantity: (bag?.quantity || 0) + inwardBags,
            reason: bulkDialog.reason || 'Bulk inward update',
          });
        })
      );
      setBulkDialog({ open: false, itemIds: [], entries: {}, reason: '' });
      fetchAll();
      setSnackbar({ open: true, message: 'Bulk inward updated', severity: 'success' });
    } catch (err) {
      setSnackbar({ open: true, message: err.response?.data?.error || 'Bulk update failed', severity: 'error' });
    }
  };

  return (
    <Box>
      <Typography variant="h4" gutterBottom>Bag Stock Management</Typography>
      <Paper sx={{ mb: 2 }}>
        <Tabs value={view} onChange={(_, v) => setView(v)}>
          <Tab value="table" label="Table View" />
          <Tab value="category" label="Category View" />
        </Tabs>
      </Paper>

      {view === 'table' && (
        <>
          <Grid container spacing={1} sx={{ mb: 2 }}>
            <Grid item xs={12} md={4}>
              <TextField
                fullWidth
                size="small"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search bag/product"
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
              <Select fullWidth size="small" value={stockFilter} onChange={(e) => setStockFilter(e.target.value)}>
                <MenuItem value="all">All</MenuItem>
                <MenuItem value="low">Low</MenuItem>
                <MenuItem value="medium">Medium</MenuItem>
                <MenuItem value="good">Good</MenuItem>
              </Select>
            </Grid>
            <Grid item xs={6} md={2}>
              <Select fullWidth size="small" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                <MenuItem value="name_asc">Name A-Z</MenuItem>
                <MenuItem value="name_desc">Name Z-A</MenuItem>
                <MenuItem value="qty_asc">Qty Low-High</MenuItem>
                <MenuItem value="qty_desc">Qty High-Low</MenuItem>
              </Select>
            </Grid>
            <Grid item xs={6} md={2}>
              <Button fullWidth variant="contained" onClick={() => setBulkDialog({ open: true, itemIds: [], entries: {}, reason: '' })}>
                Bulk Inward
              </Button>
            </Grid>
            <Grid item xs={6} md={2}>
              <Button fullWidth variant="outlined" startIcon={<ImageIcon />} onClick={() => exportAsImage('bag-stock-table', `bag-stock-${Date.now()}.png`)}>
                Export
              </Button>
            </Grid>
            <Grid item xs={6} md={2}>
              <Button fullWidth variant="outlined" startIcon={<RefreshIcon />} onClick={fetchAll}>Refresh</Button>
            </Grid>
          </Grid>

          <TableContainer component={Paper} id="bag-stock-table" sx={{ maxHeight: '72vh' }}>
            <Table stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell>Bag</TableCell>
                  <TableCell>Product</TableCell>
                  <TableCell align="right">Qty</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Updated</TableCell>
                  <TableCell>Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredStock.map((item) => {
                  const st = getStatusMeta(item.quantity);
                  return (
                    <TableRow key={item.id} sx={{ backgroundColor: st.bg }}>
                      <TableCell>{item.name}</TableCell>
                      <TableCell>{item.product_name_tamil || item.product_name || '-'}</TableCell>
                      <TableCell align="right">{item.quantity}</TableCell>
                      <TableCell>
                        <Typography sx={{ color: st.color, fontWeight: 700 }}>{st.text}</Typography>
                      </TableCell>
                      <TableCell>{item.updated_at ? new Date(item.updated_at).toLocaleString() : '-'}</TableCell>
                      <TableCell>
                        <IconButton onClick={() => { setAdjustDialog({ open: true, item }); setAdjustForm({ newQuantity: item.quantity, reason: '' }); }}>
                          <EditIcon />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}

      {view === 'category' && (
        <>
          <Box display="flex" justifyContent="space-between" mb={2}>
            <Typography variant="h6">Categories</Typography>
            <Button variant="contained" startIcon={<AddIcon />} onClick={() => openCategoryDialog(null)}>
              Create Category
            </Button>
          </Box>

          {categories.map((category) => (
            <Accordion key={category.id} id={`category-${category.id}`}>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Box display="flex" alignItems="center" justifyContent="space-between" width="100%">
                  <Typography>{category.name} ({(category.items || []).length})</Typography>
                  <Box>
                    <IconButton onClick={(e) => { e.stopPropagation(); exportAsImage(`category-${category.id}`, `bag-category-${category.id}.png`); }}>
                      <ImageIcon />
                    </IconButton>
                    <IconButton onClick={(e) => { e.stopPropagation(); openCategoryDialog(category); }}>
                      <EditIcon />
                    </IconButton>
                    <IconButton onClick={(e) => { e.stopPropagation(); deleteCategory(category.id); }}>
                      <DeleteIcon />
                    </IconButton>
                  </Box>
                </Box>
              </AccordionSummary>
              <AccordionDetails>
                <TableContainer component={Paper} variant="outlined">
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Bag</TableCell>
                        <TableCell align="right">Qty</TableCell>
                        <TableCell>Status</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {(category.items || []).map((item) => {
                        const st = getStatusMeta(item.quantity);
                        return (
                          <TableRow key={item.id} sx={{ backgroundColor: st.bg }}>
                            <TableCell>{item.name}</TableCell>
                            <TableCell align="right">{item.quantity}</TableCell>
                            <TableCell><Typography sx={{ color: st.color, fontWeight: 700 }}>{st.text}</Typography></TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>
              </AccordionDetails>
            </Accordion>
          ))}
        </>
      )}

      <Dialog open={adjustDialog.open} onClose={() => setAdjustDialog({ open: false, item: null })} maxWidth="sm" fullWidth>
        <DialogTitle>Adjust Bag Stock</DialogTitle>
        <DialogContent>
          <Alert severity="info" sx={{ mb: 2 }}>Current: {adjustDialog.item?.quantity || 0}</Alert>
          <TextField
            fullWidth
            type="number"
            label="New Quantity"
            sx={{ mb: 2 }}
            value={adjustForm.newQuantity}
            onChange={(e) => setAdjustForm((f) => ({ ...f, newQuantity: Number(e.target.value) || 0 }))}
          />
          <TextField
            fullWidth
            multiline
            rows={3}
            label="Reason"
            value={adjustForm.reason}
            onChange={(e) => setAdjustForm((f) => ({ ...f, reason: e.target.value }))}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAdjustDialog({ open: false, item: null })}>Cancel</Button>
          <Button onClick={saveAdjust} variant="contained">Save</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={categoryDialog.open} onClose={() => setCategoryDialog({ open: false, edit: null })} maxWidth="sm" fullWidth>
        <DialogTitle>{categoryDialog.edit ? 'Edit Category' : 'Create Category'}</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            label="Category Name"
            sx={{ mt: 1, mb: 2 }}
            value={categoryForm.name}
            onChange={(e) => setCategoryForm((f) => ({ ...f, name: e.target.value }))}
          />
          <Autocomplete
            multiple
            options={bagStock}
            getOptionLabel={(opt) => `${opt.name} (${opt.quantity})`}
            value={bagStock.filter((b) => categoryForm.item_ids.includes(b.id))}
            onChange={(_, value) => setCategoryForm((f) => ({ ...f, item_ids: value.map((v) => v.id) }))}
            renderInput={(params) => <TextField {...params} label="Search and add bags" />}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCategoryDialog({ open: false, edit: null })}>Cancel</Button>
          <Button variant="contained" onClick={saveCategory} disabled={!categoryForm.name}>Save</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={bulkDialog.open} onClose={() => setBulkDialog({ open: false, itemIds: [], entries: {}, reason: '' })} maxWidth="sm" fullWidth>
        <DialogTitle>Bulk Bag Inward</DialogTitle>
        <DialogContent>
          <Autocomplete
            multiple
            disableCloseOnSelect
            sx={{ mt: 1, mb: 2 }}
            options={bagStock}
            getOptionLabel={(option) => `${option.product_name_tamil || option.product_name || option.name} (${option.quantity})`}
            value={bagStock.filter((item) => bulkDialog.itemIds.includes(item.id))}
            onChange={(_, value) =>
              setBulkDialog((prev) => ({
                ...prev,
                itemIds: value.map((item) => item.id),
                entries: value.reduce((acc, item) => ({
                  ...acc,
                  [item.id]: prev.entries[item.id] || '',
                }), {}),
              }))
            }
            renderInput={(params) => <TextField {...params} label="Available products" />}
          />
          {bulkDialog.itemIds.map((itemId) => {
            const bag = bagStock.find((entry) => entry.id === itemId);
            return (
              <Grid container spacing={1} key={itemId} sx={{ mb: 1 }}>
                <Grid item xs={12} md={7}>
                  <Typography sx={{ pt: 1.5 }}>{bag?.product_name_tamil || bag?.product_name || bag?.name}</Typography>
                </Grid>
                <Grid item xs={12} md={5}>
                  <TextField
                    fullWidth
                    type="number"
                    label="Inward Bags"
                    value={bulkDialog.entries[itemId] || ''}
                    onChange={(e) => setBulkDialog((prev) => ({
                      ...prev,
                      entries: { ...prev.entries, [itemId]: e.target.value },
                    }))}
                    inputProps={{ min: 0 }}
                  />
                </Grid>
              </Grid>
            );
          })}
          <TextField
            fullWidth
            multiline
            rows={3}
            label="Reason"
            value={bulkDialog.reason}
            onChange={(e) => setBulkDialog((prev) => ({ ...prev, reason: e.target.value }))}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setBulkDialog({ open: false, itemIds: [], entries: {}, reason: '' })}>Cancel</Button>
          <Button variant="contained" onClick={applyBulkInward}>Apply</Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={snackbar.open} autoHideDuration={3000} onClose={() => setSnackbar((s) => ({ ...s, open: false }))}>
        <Alert severity={snackbar.severity}>{snackbar.message}</Alert>
      </Snackbar>
    </Box>
  );
}

export default BagStock;
