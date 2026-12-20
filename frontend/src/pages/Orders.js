import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  Grid,
  IconButton,
  InputLabel,
  LinearProgress,
  Menu,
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
  TextField,
  Tooltip,
  Typography,
  Autocomplete,
  Chip,
  Checkbox,
} from '@mui/material';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  MoreVert as MoreVertIcon,
  Refresh as RefreshIcon,
} from '@mui/icons-material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import api from '../services/api';

const statusColors = {
  New: 'primary',
  Processing: 'warning',
  Produced: 'info',
  Delivered: 'success',
  Cancelled: 'error',
};

const editableStatuses = ['New', 'Processing'];

const getProductLabel = (product) => product?.name_tamil || product?.name || '';

function Orders({ readOnly = false }) {
  const [orders, setOrders] = useState([]);
  const [parties, setParties] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);

  const [viewMode, setViewMode] = useState('table'); // NEW

  const [anchorEl, setAnchorEl] = useState(null);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [selectedOrderIds, setSelectedOrderIds] = useState([]);
  const [exportJson, setExportJson] = useState('');
  const [exportOpen, setExportOpen] = useState(false);

  const [openDialog, setOpenDialog] = useState(false);
  const [editingOrder, setEditingOrder] = useState(null);
  const [orderForm, setOrderForm] = useState({
    party_id: '',
    location: '',
    order_items: [{ product_id: '', quantity: '' }],
  });

  const [filters, setFilters] = useState({
    startDate: null,
    endDate: null,
    status: 'all',
    partyId: 'all',
  });

  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

  useEffect(() => {
    fetchAll();
  }, []);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [ordersRes, partiesRes, productsRes] = await Promise.all([
        api.getOrders(),
        api.getParties(),
        api.getProducts(),
      ]);
      setOrders(ordersRes.data || []);
      setParties(partiesRes.data || []);
      setProducts(productsRes.data || []);
    } catch {
      showSnackbar('Error loading orders data', 'error');
    } finally {
      setLoading(false);
    }
  };

  const showSnackbar = (message, severity = 'success') => {
    setSnackbar({ open: true, message, severity });
  };

  const parseItems = (order) => {
    try {
      const items =
        typeof order.order_items === 'string'
          ? JSON.parse(order.order_items)
          : order.order_items;
      return Array.isArray(items) ? items : [];
    } catch {
      return [];
    }
  };

  // // ✅ FIXED PERFORMANCE
  // const productMap = useMemo(() => {
  //   const map = {};
  //   products.forEach((p) => (map[p.id] = p));
  //   return map;
  // }, [products]);

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const orderDate = new Date(order.order_date || order.created_at);
      if (filters.startDate && orderDate < new Date(filters.startDate)) return false;
      if (filters.endDate && orderDate > new Date(filters.endDate)) return false;
      if (filters.status !== 'all' && order.status !== filters.status) return false;
      if (filters.partyId !== 'all' && order.party_id !== Number(filters.partyId)) return false;
      return true;
    });
  }, [orders, filters]);

  const selectableProducts = useMemo(() => products, [products]);

  // ✅ ONLY NEW ORDERS FOR CARD VIEW
  const newOrders = useMemo(() => {
    return filteredOrders.filter((order) => order.status === 'New');
  }, [filteredOrders]);

  const visibleOrders = viewMode === 'card' ? newOrders : filteredOrders;
  const selectedVisibleCount = visibleOrders.filter((order) => selectedOrderIds.includes(order.id)).length;
  const toggleOrder = (id) => setSelectedOrderIds((ids) => ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id]);
  const toggleVisibleOrders = () => setSelectedOrderIds((ids) => {
    const visibleIds = visibleOrders.map((order) => order.id);
    return selectedVisibleCount === visibleIds.length
      ? ids.filter((id) => !visibleIds.includes(id))
      : [...new Set([...ids, ...visibleIds])];
  });
  const prepareExport = () => {
    const selected = orders.filter((order) => selectedOrderIds.includes(order.id));
    const payload = {
      format: 'orders-management-dispatch-draft',
      version: 1,
      exportedAt: new Date().toISOString(),
      orders: selected.map((order) => ({
        id: order.id,
        orderDate: order.order_date || order.created_at,
        partyName: order.party_name || '',
        location: order.location || '',
        items: parseItems(order).map((item) => {
          const product = products.find((entry) => entry.id === Number(item.product_id));
          return {
            sourceProductId: Number(item.product_id),
            productNameTamil: product?.name_tamil || product?.name || '',
            productNameEnglish: product?.name_english || product?.name || '',
            weightKg: product?.weight_per_bag_kg ?? null,
            quantity: Number(item.quantity),
          };
        }),
      })),
    };
    setExportJson(JSON.stringify(payload, null, 2));
    setExportOpen(true);
  };

  const openCreateDialog = () => {
    setEditingOrder(null);
    setOrderForm({ party_id: '', location: '', order_items: [{ product_id: '', quantity: '' }] });
    setOpenDialog(true);
  };

  const openEditDialog = (order) => {
    const items = parseItems(order).map((i) => ({
      product_id: String(i.product_id),
      quantity: String(i.quantity),
    }));
    setEditingOrder(order);
    setOrderForm({
      party_id: String(order.party_id || ''),
      location: order.location || '',
      order_items: items.length ? items : [{ product_id: '', quantity: '' }],
    });
    setOpenDialog(true);
  };

  const addItem = () => {
    setOrderForm((prev) => ({ ...prev, order_items: [...prev.order_items, { product_id: '', quantity: '' }] }));
  };

  const removeItem = (index) => {
    setOrderForm((prev) => {
      const next = [...prev.order_items];
      next.splice(index, 1);
      return { ...prev, order_items: next.length ? next : [{ product_id: '', quantity: '' }] };
    });
  };

  const updateItem = (index, field, value) => {
    setOrderForm((prev) => {
      const next = [...prev.order_items];
      next[index] = { ...next[index], [field]: value };
      return { ...prev, order_items: next };
    });
  };

  const handleSaveOrder = async () => {
    const items = orderForm.order_items
      .map((i) => ({
        product_id: Number(i.product_id),
        quantity: Number(i.quantity),
      }))
      .filter((i) => i.product_id && i.quantity > 0);

    if (!orderForm.party_id || items.length === 0) {
      showSnackbar('Select party and at least one valid product entry', 'warning');
      return;
    }

    try {
      if (editingOrder) {
        await api.updateOrder(editingOrder.id, {
          party_id: Number(orderForm.party_id),
          location: orderForm.location.trim(),
          order_items: items,
        });
        showSnackbar('Order updated successfully');
      } else {
        await api.createOrder({
          party_id: Number(orderForm.party_id),
          location: orderForm.location.trim(),
          order_items: items,
        });
        showSnackbar('Order created successfully');
      }

      setOpenDialog(false);
      await fetchAll();
      api.recalculateShortages();
    } catch (err) {
      showSnackbar(err.response?.data?.error || 'Failed to save order', 'error');
    }
  };

  const handleStatusChange = async (status) => {
    try {
      await api.updateOrderStatus(selectedOrder.id, status);
      showSnackbar(`Order status updated to ${status}`);
      handleMenuClose();
      fetchAll();
      api.recalculateShortages();
    } catch {
      showSnackbar('Failed to update status', 'error');
    }
  };

  const handleDelete = async () => {
    try {
      await api.deleteOrder(selectedOrder.id);
      showSnackbar('Order deleted');
      handleMenuClose();
      fetchAll();
      api.recalculateShortages();
    } catch {
      showSnackbar('Failed to delete order', 'error');
    }
  };

  const handleMenuOpen = (event, order) => {
    setAnchorEl(event.currentTarget);
    setSelectedOrder(order);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
    setSelectedOrder(null);
  };

  return (
    <Box>
      {/* HEADER */}
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
        <Typography variant="h4">Orders Management</Typography>

        <Box display="flex" gap={1}>
          <Button variant="contained" disabled={!selectedOrderIds.length} onClick={prepareExport}>
            Export selected JSON ({selectedOrderIds.length})
          </Button>
          <Button
            variant="outlined"
            onClick={() =>
              setViewMode((v) => (v === 'table' ? 'card' : 'table'))
            }
          >
            {viewMode === 'table' ? 'Card View' : 'Table View'}
          </Button>

          <Button variant="outlined" startIcon={<RefreshIcon />} onClick={fetchAll}>
            Refresh
          </Button>

          {!readOnly && <Button variant="contained" startIcon={<AddIcon />} onClick={openCreateDialog}>
            New Order
          </Button>}
        </Box>
      </Box>

      {loading && <LinearProgress sx={{ mb: 1 }} />}

      {visibleOrders.length > 0 && (
        <FormControlLabel control={<Checkbox checked={selectedVisibleCount === visibleOrders.length} indeterminate={selectedVisibleCount > 0 && selectedVisibleCount < visibleOrders.length} onChange={toggleVisibleOrders} />} label="Select visible orders" sx={{ mb: 1 }} />
      )}

      {/* ✅ VIEW SWITCH */}
      {viewMode === 'card' ? (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' }, gap: 2 }}>
          {newOrders.map((order) => {
            const items = parseItems(order);

            return (
              <Card key={order.id}>
                <CardContent>
                  <Checkbox checked={selectedOrderIds.includes(order.id)} onChange={() => toggleOrder(order.id)} inputProps={{ 'aria-label': `Select order ${order.id}` }} />
                  <Typography variant="h6">
                    {order.party_name}{order.location ? ` ${order.location}` : ''}
                  </Typography>

                  <Box display="flex" flexDirection="column" gap={0.5}>
                    {items.map((item, idx) => {
                      const product = products.find((p) => p.id === Number(item.product_id));
                      return (
                        <Typography key={idx} variant="body2">
                          • {getProductLabel(product) || `Product ${item.product_id}`} — {item.quantity}
                        </Typography>
                      );
                    })}
                  </Box>

                  {/* <Typography mt={1} variant="caption">
                    {new Date(order.order_date || order.created_at).toLocaleDateString()}
                  </Typography>

                  <Box mt={1} display="flex" justifyContent="flex-end">
                    <IconButton onClick={(e) => handleMenuOpen(e, order)}>
                      <MoreVertIcon />
                    </IconButton>
                  </Box> */}
                </CardContent>
              </Card>
            );
          })}
        </Box>
      ) : (
      <Box>
      <LocalizationProvider dateAdapter={AdapterDateFns}>
        <Paper sx={{ p: 2, mb: 2 }}>
          <Grid container spacing={2}>
            <Grid item xs={12} md={3}>
              <DatePicker
                label="Start Date"
                value={filters.startDate}
                onChange={(date) => setFilters((f) => ({ ...f, startDate: date }))}
                slotProps={{ textField: { size: 'small', fullWidth: true }, field: {clearable: true} }}
              />
            </Grid>
            <Grid item xs={12} md={3}>
              <DatePicker
                label="End Date"
                value={filters.endDate}
                onChange={(date) => setFilters((f) => ({ ...f, endDate: date }))}
                slotProps={{ textField: { size: 'small', fullWidth: true }, field: {clearable: true} }}
              />
            </Grid>
            <Grid item xs={12} md={3}>
              <FormControl fullWidth size="small">
                <InputLabel>Status</InputLabel>
                <Select
                  value={filters.status}
                  label="Status"
                  onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
                >
                  <MenuItem value="all">All</MenuItem>
                  <MenuItem value="New">New</MenuItem>
                  <MenuItem value="Processing">Processing</MenuItem>
                  <MenuItem value="Produced">Produced</MenuItem>
                  <MenuItem value="Delivered">Delivered</MenuItem>
                  <MenuItem value="Cancelled">Cancelled</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} md={3}>
              <Autocomplete
                size="small"
                
                options={[{ id: 'all', name: 'All Parties' }, ...parties]}
                getOptionLabel={(option) => option.name}
                filterOptions={(options, state) => {
                  const term = state.inputValue.toLowerCase();
                  return options.filter((option) => option.name.toLowerCase().includes(term));
                }}
                value={
                  filters.partyId === 'all'
                    ? { id: 'all', name: 'All Parties' }
                    : parties.find((p) => p.id === Number(filters.partyId)) || null
                }
                onChange={(_, value) => {
                  setFilters((f) => ({ ...f, partyId: value ? value.id : 'all' }));
                }}
                renderInput={(params) => <TextField {...params} label="Party" />}
              />
            </Grid>
          </Grid>
        </Paper>
      </LocalizationProvider>

      {loading && <LinearProgress sx={{ mb: 1 }} />}

        <TableContainer component={Paper} sx={{ maxHeight: '72vh' }}>
          <Table stickyHeader>
            <TableHead>
              <TableRow>
                <TableCell padding="checkbox" />
                <TableCell>Order #</TableCell>
                <TableCell>Party</TableCell>
                <TableCell>Products</TableCell>
                <TableCell align="right">Total Qty</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Date</TableCell>
                {!readOnly && <TableCell>Actions</TableCell>}
              </TableRow>
            </TableHead>

            <TableBody>
              {filteredOrders.map((order) => {
                const items = parseItems(order);

                return (
                  <TableRow key={order.id}>
                    <TableCell padding="checkbox"><Checkbox checked={selectedOrderIds.includes(order.id)} onChange={() => toggleOrder(order.id)} inputProps={{ 'aria-label': `Select order ${order.id}` }} /></TableCell>
                    <TableCell>#{order.id}</TableCell>
                    <TableCell>{order.party_name}{order.location ? ` ${order.location}` : ''}</TableCell>

                    <TableCell>
                      {items.map((item, idx) => {
                        const product = products.find((p) => p.id === Number(item.product_id));
                        return (
                          <Typography key={idx} variant="body2">
                            {getProductLabel(product)} - {item.quantity}
                          </Typography>
                        );
                      })}
                    </TableCell>

                    <TableCell align="right">{order.total_quantity || 0}</TableCell>

                    <TableCell>
                      <Chip size="small" label={order.status} />
                    </TableCell>

                    <TableCell>
                      {new Date(order.order_date || order.created_at).toLocaleDateString()}
                    </TableCell>

                    {!readOnly && <TableCell>
                      <IconButton onClick={(e) => handleMenuOpen(e, order)}>
                        <MoreVertIcon />
                      </IconButton>
                    </TableCell>}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>

        <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={handleMenuClose}>
        {selectedOrder && editableStatuses.includes(selectedOrder.status) && (
          <MenuItem
            onClick={() => {
              openEditDialog(selectedOrder);
              handleMenuClose();
            }}
          >
            <EditIcon fontSize="small" sx={{ mr: 1 }} /> Edit
          </MenuItem>
        )}
        <MenuItem onClick={() => handleStatusChange('New')}>Mark as New</MenuItem>
        <MenuItem onClick={() => handleStatusChange('Processing')}>Mark as Processing</MenuItem>
        <MenuItem onClick={() => handleStatusChange('Produced')}>Mark as Produced</MenuItem>
        <MenuItem onClick={() => handleStatusChange('Delivered')}>Mark as Delivered</MenuItem>
        <MenuItem onClick={() => handleStatusChange('Cancelled')}>Mark as Cancelled</MenuItem>
        <MenuItem onClick={handleDelete} sx={{ color: 'error.main' }}>
          <DeleteIcon fontSize="small" sx={{ mr: 1 }} /> Delete
        </MenuItem>
      </Menu>
      </Box>  
      )}
    <Dialog open={exportOpen} onClose={() => setExportOpen(false)} fullWidth maxWidth="md">
      <DialogTitle>Selected orders JSON</DialogTitle>
      <DialogContent>
        <Typography variant="body2" sx={{ mb: 1 }}>Copy this JSON, then use Import orders JSON in Loading. Review products, quantities, factory, and date before saving.</Typography>
        <TextField multiline fullWidth minRows={10} maxRows={20} value={exportJson} inputProps={{ readOnly: true, 'aria-label': 'Selected orders JSON' }} />
      </DialogContent>
      <DialogActions>
        <Button onClick={() => setExportOpen(false)}>Close</Button>
        <Button onClick={async () => {
          try { await navigator.clipboard.writeText(exportJson); showSnackbar('JSON copied'); }
          catch { showSnackbar('Select the text and copy it manually', 'warning'); }
        }}>Copy JSON</Button>
      </DialogActions>
    </Dialog>
    <Dialog open={openDialog} onClose={() => setOpenDialog(false)} fullWidth maxWidth="md">
        <DialogTitle>{editingOrder ? 'Edit Order' : 'Create New Order'}</DialogTitle>
        <DialogContent>
          <Box mt={1}>
            <FormControl fullWidth sx={{ mb: 2 }}>
              <InputLabel>Party</InputLabel>
              <Select
                label="Party"
                value={orderForm.party_id}
                onChange={(e) => setOrderForm((prev) => ({ ...prev, party_id: e.target.value }))}
              >
                {parties.map((party) => (
                  <MenuItem key={party.id} value={String(party.id)}>{party.name}</MenuItem>
                ))}
              </Select>
            </FormControl>

            <TextField
              fullWidth
              label="Location (optional)"
              value={orderForm.location}
              onChange={(e) => setOrderForm((prev) => ({ ...prev, location: e.target.value }))}
              sx={{ mb: 2 }}
            />

            {orderForm.order_items.map((item, index) => (
              <Card key={index} variant="outlined" sx={{ mb: 1 }}>
                <CardContent>
                  <Grid container spacing={1} alignItems="center">
                    <Grid item xs={12} md={7}>
                      <Autocomplete
                        size="small"
                        options={selectableProducts}
                        getOptionLabel={getProductLabel}
                        value={selectableProducts.find((p) => String(p.id) === item.product_id) || null}
                        onChange={(_, value) => updateItem(index, 'product_id', value ? String(value.id) : '')}
                        filterOptions={(options, state) => {
                          const term = state.inputValue.toLowerCase();
                          return options.filter((option) =>
                            [option.name, option.name_tamil, option.name_english, option.keywords]
                              .filter(Boolean)
                              .some((value) => value.toLowerCase().includes(term))
                          );
                        }}
                        renderInput={(params) => <TextField {...params} label="Product" />}
                      />
                    </Grid>
                    <Grid item xs={10} md={4}>
                      <TextField
                        fullWidth
                        size="small"
                        type="number"
                        label="Quantity"
                        value={item.quantity}
                        onChange={(e) => updateItem(index, 'quantity', e.target.value)}
                        inputProps={{ min: 1 }}
                      />
                    </Grid>
                    <Grid item xs={2} md={1}>
                      <Tooltip title="Remove row">
                        <IconButton color="error" onClick={() => removeItem(index)}>
                          <DeleteIcon />
                        </IconButton>
                      </Tooltip>
                    </Grid>
                  </Grid>
                </CardContent>
              </Card>
            ))}

            <Button variant="outlined" onClick={addItem} startIcon={<AddIcon />}>
              Add Product
            </Button>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDialog(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSaveOrder}>{editingOrder ? 'Update' : 'Create'}</Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={3000}
        onClose={() => setSnackbar((s) => ({ ...s, open: false }))}
      >
        <Alert severity={snackbar.severity}>{snackbar.message}</Alert>
      </Snackbar>
    </Box>
  );
}

export default Orders;
