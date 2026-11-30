// frontend/src/pages/Products.js - Updated version without bag selection
import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  IconButton,
  Chip,
  FormControlLabel,
  Switch,
  Alert,
  Snackbar,
  Tooltip,
  LinearProgress,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  DragIndicator as DragIcon,
} from '@mui/icons-material';
import { DragDropContext, Droppable, Draggable } from 'react-beautiful-dnd';
import api from '../services/api';

function Products() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [openDialog, setOpenDialog] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    name_tamil: '',
    name_english: '',
    keywords: '',
    weight_per_bag_kg: 50,
    price_per_unit: 0,
    is_active: true
  });
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const response = await api.getProducts();
      setProducts(response.data);
    } catch (error) {
      console.error('Error fetching products:', error);
      showSnackbar('Error fetching products', 'error');
    } finally {
      setLoading(false);
    }
  };

  const showSnackbar = (message, severity) => {
    setSnackbar({ open: true, message, severity });
  };

  const handleSubmit = async () => {
    if (!formData.name) {
      showSnackbar('Product name is required', 'warning');
      return;
    }

    try {
      if (editingProduct) {
        console.log(formData);
        await api.updateProduct(editingProduct.id, formData);
        showSnackbar('Product updated successfully', 'success');
      } else {
        console.log(formData);
        await api.createProduct(formData);
        showSnackbar('Product created successfully with automatic bag stock', 'success');
      }
      
      setOpenDialog(false);
      setEditingProduct(null);
      setFormData({ name: '', name_tamil: '', name_english: '', keywords: '', weight_per_bag_kg: 50, price_per_unit: 0, is_active: true });
      fetchProducts();
    } catch (error) {
      showSnackbar(error.response?.data?.error || 'Error saving product', 'error');
    }
  };

  const handleEdit = (product) => {
    setEditingProduct(product);
    setFormData({
      name: product.name,
      name_tamil: product.name_tamil || '',
      name_english: product.name_english || '',
      keywords: product.keywords || '',
      weight_per_bag_kg: product.weight_per_bag_kg,
      price_per_unit: product.price_per_unit || 0,
      is_active: product.is_active === 1 || product.is_active === true
    });
    setOpenDialog(true);
  };

  const handleDelete = async (productId) => {
    if (window.confirm('Are you sure you want to delete this product? This will also delete its associated bag stock.')) {
      try {
        await api.deleteProduct(productId);
        showSnackbar('Product and bag stock deleted successfully', 'success');
        fetchProducts();
      } catch (error) {
        showSnackbar(error.response?.data?.error || 'Error deleting product', 'error');
      }
    }
  };

  const onDragEnd = async (result) => {
    if (!result.destination) return;

    const items = Array.from(products);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);

    setProducts(items);

    try {
      await api.updateProductSort({ sortedProducts: items });
      showSnackbar('Sort order updated', 'success');
    } catch (error) {
      showSnackbar('Error updating sort order', 'error');
      fetchProducts(); // Revert on error
    }
  };

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4">Products Management</Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => setOpenDialog(true)}
        >
          Add Product
        </Button>
      </Box>

      {loading && <LinearProgress sx={{ mb: 2 }} />}

      <DragDropContext onDragEnd={onDragEnd}>
        <Droppable droppableId="products">
          {(provided) => (
            <TableContainer 
              component={Paper}
              ref={provided.innerRef}
              {...provided.droppableProps}
              sx={{ maxHeight: '72vh' }}
            >
              <Table stickyHeader>
                <TableHead>
                  <TableRow>
                    <TableCell width={50}></TableCell>
                    <TableCell>Tamil Name</TableCell>
                    <TableCell>Keywords</TableCell>
                    <TableCell>Weight/Bag (kg)</TableCell>
                    <TableCell>Rate</TableCell>
                    <TableCell>Bag Stock</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {products.map((product, index) => (
                    <Draggable 
                      key={product.id} 
                      draggableId={product.id.toString()} 
                      index={index}
                    >
                      {(provided) => (
                        <TableRow
                          ref={provided.innerRef}
                          {...provided.draggableProps}
                          {...provided.dragHandleProps}
                          sx={{
                            opacity: product.is_active ? 1 : 0.7,
                            backgroundColor: product.is_active ? 'inherit' : '#f5f5f5'
                          }}
                        >
                          <TableCell>
                            <DragIcon />
                          </TableCell>
                          <TableCell>
                            <Typography variant="body1" fontWeight={product.is_active ? 'normal' : 'light'}>
                              {product.name_tamil || product.name}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            {product.keywords ? (
                              <Box display="flex" gap={0.5} flexWrap="wrap">
                                {product.keywords.split(',').map((keyword, i) => (
                                  <Chip 
                                    key={i} 
                                    label={keyword.trim()} 
                                    size="small" 
                                    variant="outlined"
                                  />
                                ))}
                              </Box>
                            ) : (
                              <Typography variant="body2" color="textSecondary">
                                No keywords
                              </Typography>
                            )}
                          </TableCell>
                          <TableCell>{product.weight_per_bag_kg} kg</TableCell>
                          <TableCell>{product.price_per_unit || 0}</TableCell>
                          <TableCell>
                            {product.bag_id ? (
                              <Tooltip title={`Bag: ${product.bag_name || product.name + ' Bag'}`}>
                                <Chip 
                                  label={`${product.bag_quantity || 0} bags`}
                                  size="small"
                                  color={product.bag_quantity > 100 ? 'success' : product.bag_quantity > 0 ? 'warning' : 'error'}
                                />
                              </Tooltip>
                            ) : (
                              <Chip label="No bag" size="small" variant="outlined" color="warning" />
                            )}
                          </TableCell>
                          <TableCell>
                            <Chip 
                              label={product.is_active ? 'Active' : 'Inactive'}
                              color={product.is_active ? 'success' : 'default'}
                              size="small"
                            />
                          </TableCell>
                          <TableCell>
                            <IconButton onClick={() => handleEdit(product)}>
                              <EditIcon />
                            </IconButton>
                            <IconButton onClick={() => handleDelete(product.id)}>
                              <DeleteIcon />
                            </IconButton>
                          </TableCell>
                        </TableRow>
                      )}
                    </Draggable>
                  ))}
                  {provided.placeholder}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Droppable>
      </DragDropContext>

      <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          {editingProduct ? 'Edit Product' : 'Add New Product'}
        </DialogTitle>
        <DialogContent>
          <Box display="flex" flexDirection="column" gap={2} mt={1}>
            <TextField
              label="Product Name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
              fullWidth
              autoFocus
            />
            <TextField
              label="Tamil Alias"
              value={formData.name_tamil}
              onChange={(e) => setFormData({ ...formData, name_tamil: e.target.value })}
              fullWidth
            />
            <TextField
              label="English Alias"
              value={formData.name_english}
              onChange={(e) => setFormData({ ...formData, name_english: e.target.value })}
              fullWidth
            />
            <TextField
              label="Keywords (comma separated)"
              value={formData.keywords}
              onChange={(e) => setFormData({ ...formData, keywords: e.target.value })}
              helperText="Used for Telegram message matching"
              fullWidth
              multiline
              rows={2}
            />
            <TextField
              label="Weight per Bag (kg)"
              type="number"
              value={formData.weight_per_bag_kg}
              onChange={(e) => setFormData({ ...formData, weight_per_bag_kg: parseFloat(e.target.value) })}
              inputProps={{ step: 1, min: 0 }}
              fullWidth
            />
            <TextField
              label="Default Rate"
              type="number"
              value={formData.price_per_unit}
              onChange={(e) => setFormData({ ...formData, price_per_unit: parseFloat(e.target.value) || 0 })}
              inputProps={{ step: 1, min: 0 }}
              fullWidth
            />
            <FormControlLabel
              control={
                <Switch
                  checked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                />
              }
              label="Active (used only for default Factory Stock visibility)"
            />
            {/* {!editingProduct && (
              <Alert severity="info" sx={{ mt: 1 }}>
                A bag stock entry with the name "{formData.name || 'Product'} Bag" will be automatically created with 0 bags.
              </Alert>
            )} */}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDialog(false)}>Cancel</Button>
          <Button onClick={handleSubmit} variant="contained">
            {editingProduct ? 'Update' : 'Create'}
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

export default Products;
