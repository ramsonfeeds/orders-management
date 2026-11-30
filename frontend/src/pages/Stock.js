// import React, { useState, useEffect } from 'react';
// import {
//   Box,
//   Typography,
//   Button,
//   Dialog,
//   DialogTitle,
//   DialogContent,
//   DialogActions,
//   TextField,
//   Table,
//   TableBody,
//   TableCell,
//   TableContainer,
//   TableHead,
//   TableRow,
//   Paper,
//   IconButton,
//   Tab,
//   Tabs,
//   Chip,
//   Card,
//   CardContent,
//   Snackbar,
//   Alert,
// } from '@mui/material';
// import {
//   Add as AddIcon,
//   Edit as EditIcon,
//   Delete as DeleteIcon,
//   Image as ImageIcon,
//   DragIndicator as DragIcon,
// } from '@mui/icons-material';
// import { DragDropContext, Droppable, Draggable } from 'react-beautiful-dnd';
// import axios from 'axios';
// import html2canvas from 'html2canvas';

// function Stock() {
//   const [tabValue, setTabValue] = useState(0);
//   const [products, setProducts] = useState([]);
//   const [factoryRStock, setFactoryRStock] = useState([]);
//   const [factorySStock, setFactorySStock] = useState([]);
//   const [openDialog, setOpenDialog] = useState(false);
//   const [editingItem, setEditingItem] = useState(null);
//   const [formData, setFormData] = useState({
//     product_id: '',
//     available_bags: 0,
//     factory: 'R' // Default to Factory R
//   });
//   const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

//   useEffect(() => {
//     fetchProducts();
//     fetchFactoryRStock();
//     fetchFactorySStock();
//   }, []);

//   const fetchProducts = async () => {
//     try {
//       const response = await axios.get('http://localhost:5000/api/products');
//       setProducts(response.data);
//     } catch (error) {
//       console.error('Error fetching products:', error);
//     }
//   };

//   const fetchFactoryRStock = async () => {
//     try {
//       const response = await axios.get('http://localhost:5000/api/stock/factory/R');
//       setFactoryRStock(response.data);
//     } catch (error) {
//       console.error('Error fetching Factory R stock:', error);
//     }
//   };

//   const fetchFactorySStock = async () => {
//     try {
//       const response = await axios.get('http://localhost:5000/api/stock/factory/S');
//       setFactorySStock(response.data);
//     } catch (error) {
//       console.error('Error fetching Factory S stock:', error);
//     }
//   };

//   const getCurrentFactory = () => {
//     return tabValue === 0 ? 'R' : 'S';
//   };

//   const getCurrentStock = () => {
//     return tabValue === 0 ? factoryRStock : factorySStock;
//   };

//   const refreshCurrentStock = () => {
//     if (tabValue === 0) {
//       fetchFactoryRStock();
//     } else {
//       fetchFactorySStock();
//     }
//   };

//   const handleSubmit = async () => {
//     try {
//       const factory = getCurrentFactory();
//       const stockData = { ...formData, factory };

//       if (editingItem) {
//         await axios.put(`http://localhost:5000/api/stock/${editingItem.id}`, stockData);
//         setSnackbar({ open: true, message: `Factory ${factory} stock updated`, severity: 'success' });
//       } else {
//         await axios.post('http://localhost:5000/api/stock', stockData);
//         setSnackbar({ open: true, message: `Stock added to Factory ${factory}`, severity: 'success' });
//       }
      
//       setOpenDialog(false);
//       setEditingItem(null);
//       setFormData({ product_id: '', available_bags: 0, factory });
//       refreshCurrentStock();
//     } catch (error) {
//       setSnackbar({ open: true, message: 'Error saving stock', severity: 'error' });
//       console.error('Error saving stock:', error);
//     }
//   };

//   const handleEdit = (item) => {
//     setEditingItem(item);
//     setFormData({
//       product_id: item.product_id,
//       available_bags: item.available_bags,
//       factory: item.factory
//     });
//     setOpenDialog(true);
//   };

//   const handleDelete = async (id) => {
//     const factory = getCurrentFactory();
//     if (window.confirm(`Are you sure you want to delete this stock from Factory ${factory}?`)) {
//       try {
//         await axios.delete(`http://localhost:5000/api/stock/${id}`);
//         setSnackbar({ open: true, message: `Stock deleted from Factory ${factory}`, severity: 'success' });
//         refreshCurrentStock();
//       } catch (error) {
//         setSnackbar({ open: true, message: 'Error deleting stock', severity: 'error' });
//         console.error('Error deleting stock:', error);
//       }
//     }
//   };

//   const onDragEnd = async (result) => {
//     if (!result.destination) return;

//     const factory = getCurrentFactory();
//     const currentStock = getCurrentStock();
//     const items = Array.from(currentStock);
//     const [reorderedItem] = items.splice(result.source.index, 1);
//     items.splice(result.destination.index, 0, reorderedItem);

//     // Update local state
//     if (factory === 'R') {
//       setFactoryRStock(items);
//     } else {
//       setFactorySStock(items);
//     }

//     try {
//       await axios.put(`http://localhost:5000/api/stock/sort/update/${factory}`, {
//         sortedStock: items
//       });
//       setSnackbar({ open: true, message: 'Order updated successfully', severity: 'success' });
//     } catch (error) {
//       console.error('Error updating sort order:', error);
//       setSnackbar({ open: true, message: 'Error updating order', severity: 'error' });
//       refreshCurrentStock(); // Revert on error
//     }
//   };


//   // const exportToImage = async () => {
//   //   const factory = getCurrentFactory();
//   //   const factoryName = factory === 'R' ? 'Factory R' : 'Factory S';
//   //   const currentStock = getCurrentStock();
//   //   const today = new Date().toISOString().split('T')[0];

//   //   try {
//   //     // Create a simple HTML string for export
//   //     let html = `
//   //       <div style="padding: 20px; background: white;">
//   //         <h2 style="text-align: center; margin-bottom: 10px;">${factoryName} Stock Report</h2>
//   //         <p style="text-align: center; margin-bottom: 20px;">Date: ${today}</p>
//   //         <table border="1" cellpadding="10" cellspacing="0" style="border-collapse: collapse; width: 100%;">
//   //           <thead>
//   //             <tr style="background: #f5f5f5;">
//   //               <th>Product Name</th>
//   //               <th>Available Bags</th>
//   //               <th>Weight per Bag (kg)</th>
//   //               <th>Total Weight (kg)</th>
//   //             </tr>
//   //           </thead>
//   //           <tbody>
//   //     `;

//   //     currentStock.forEach(item => {
//   //       const totalWeight = (item.available_bags * item.weight_per_bag_kg).toFixed(2);
//   //       html += `
//   //         <tr>
//   //           <td>${item.product_name}</td>
//   //           <td>${item.available_bags} bags</td>
//   //           <td>${item.weight_per_bag_kg} kg</td>
//   //           <td>${totalWeight} kg</td>
//   //         </tr>
//   //       `;
//   //     });

//   //     html += `
//   //           </tbody>
//   //         </table>
//   //       </div>
//   //     `;

//   //     // Create a temporary container
//   //     const tempContainer = document.createElement('div');
//   //     tempContainer.innerHTML = html;
//   //     tempContainer.style.position = 'absolute';
//   //     tempContainer.style.left = '-9999px';
//   //     document.body.appendChild(tempContainer);

//   //     const canvas = await html2canvas(tempContainer, {
//   //       backgroundColor: '#ffffff',
//   //       scale: 2,
//   //       useCORS: true,
//   //     });

//   //     document.body.removeChild(tempContainer);

//   //     const imgData = canvas.toDataURL('image/png');
      
//   //     const link = document.createElement('a');
//   //     link.href = imgData;
//   //     link.download = `${factoryName.toLowerCase().replace(' ', '-')}-stock-${today}.png`;
//   //     document.body.appendChild(link);
//   //     link.click();
//   //     document.body.removeChild(link);
      
//   //     setSnackbar({ open: true, message: `${factoryName} stock exported`, severity: 'success' });
//   //   } catch (error) {
//   //     console.error('Error exporting image:', error);
//   //     setSnackbar({ open: true, message: 'Error exporting image', severity: 'error' });
//   //   }
//   // };

//  //--

//   // const exportToImage = async () => {
//   //   const factory = getCurrentFactory();
//   //   const factoryName = factory === 'R' ? 'Factory R' : 'Factory S';
//   //   const table = document.getElementById(`factory-${factory}-table`);
    
//   //   if (!table) {
//   //     setSnackbar({ open: true, message: 'Table element not found', severity: 'error' });
//   //     return;
//   //   }

//   //   try {
//   //     // Create a clean copy of the table for export
//   //     const exportTable = table.cloneNode(true);
      
//   //     // Remove drag and drop related attributes that might cause issues
//   //     const draggableElements = exportTable.querySelectorAll('[data-rbd-draggable-id], [data-rbd-droppable-id]');
//   //     draggableElements.forEach(el => {
//   //       el.removeAttribute('data-rbd-draggable-id');
//   //       el.removeAttribute('data-rbd-droppable-id');
//   //       el.removeAttribute('data-rbd-drag-handle-draggable-id');
//   //     });
      
//   //     // Remove drag icons from the export table
//   //     const dragIcons = exportTable.querySelectorAll('.MuiSvgIcon-root');
//   //     dragIcons.forEach(icon => {
//   //       const row = icon.closest('tr');
//   //       if (row && icon.textContent === 'drag_indicator') {
//   //         const td = icon.closest('td');
//   //         if (td) td.innerHTML = '';
//   //       }
//   //     });

//   //     const today = new Date().toISOString().split('T')[0];
      
//   //     // Create title row
//   //     const titleRow = document.createElement('tr');
//   //     const titleCell = document.createElement('td');
//   //     titleCell.colSpan = 6; // Changed to 6 to match your table columns
//   //     titleCell.innerHTML = `<h2>${factoryName} Stock Report</h2><p>Date: ${today}</p>`;
//   //     titleCell.style.textAlign = 'center';
//   //     titleCell.style.padding = '20px';
//   //     titleCell.style.borderBottom = '2px solid #333';
//   //     titleRow.appendChild(titleCell);
      
//   //     // Insert title at the beginning
//   //     const tbody = exportTable.querySelector('tbody');
//   //     if (tbody.firstChild) {
//   //       tbody.insertBefore(titleRow, tbody.firstChild);
//   //     }

//   //     // Create a temporary container for html2canvas
//   //     const tempContainer = document.createElement('div');
//   //     tempContainer.style.position = 'absolute';
//   //     tempContainer.style.left = '-9999px';
//   //     tempContainer.style.top = '-9999px';
//   //     tempContainer.appendChild(exportTable);
//   //     document.body.appendChild(tempContainer);

//   //     const canvas = await html2canvas(exportTable, {
//   //       backgroundColor: '#ffffff',
//   //       scale: 2, // Higher resolution
//   //       useCORS: true,
//   //       logging: false, // Disable logging
//   //       onclone: (clonedDoc) => {
//   //         // Additional cleanup on cloned document
//   //         const clonedDragElements = clonedDoc.querySelectorAll('[data-rbd-draggable-id]');
//   //         clonedDragElements.forEach(el => {
//   //           el.removeAttribute('data-rbd-draggable-id');
//   //           el.removeAttribute('data-rbd-drag-handle-draggable-id');
//   //         });
//   //       }
//   //     });
      
//   //     // Clean up temporary container
//   //     document.body.removeChild(tempContainer);

//   //     const imgData = canvas.toDataURL('image/png');
      
//   //     const link = document.createElement('a');
//   //     link.href = imgData;
//   //     link.download = `${factoryName.toLowerCase().replace(' ', '-')}-stock-${today}.png`;
//   //     document.body.appendChild(link);
//   //     link.click();
//   //     document.body.removeChild(link);
      
//   //     setSnackbar({ open: true, message: `${factoryName} stock exported`, severity: 'success' });
//   //   } catch (error) {
//   //     console.error('Error exporting image:', error);
//   //     setSnackbar({ open: true, message: 'Error exporting image', severity: 'error' });
//   //   }
//   // };


// const exportToImage = async () => {
//   const factory = getCurrentFactory();
//   const factoryName = factory === 'R' ? 'Factory R' : 'Factory S';
//   const element = document.getElementById(`factory-${tabValue === 0 ? 'R' : 'S'}-table`);
  
//   console.log('Export element:', element); // Debug log
//   console.log('Element HTML:', element?.outerHTML); // Debug log
  
//   if (!element) {
//     setSnackbar({ open: true, message: 'Export element not found', severity: 'error' });
//     return;
//   }

//   try {
//     // Try to clean up drag and drop attributes before exporting
//     const dragElements = element.querySelectorAll('[data-rbd-draggable-id]');
//     console.log('Drag elements found:', dragElements.length); // Debug log
    
//     const canvas = await html2canvas(element, {
//       backgroundColor: '#ffffff',
//       scale: 2,
//       useCORS: true,
//       logging: true, // Enable logging to see what's happening
//       onclone: (clonedDoc, element) => {
//         console.log('Cloning element'); // Debug log
//         // Clean up drag attributes in the clone
//         const clonedDragElements = clonedDoc.querySelectorAll('[data-rbd-draggable-id]');
//         clonedDragElements.forEach(el => {
//           el.removeAttribute('data-rbd-draggable-id');
//           el.removeAttribute('data-rbd-drag-handle-draggable-id');
//         });
//       }
//     });
    
//     const imgData = canvas.toDataURL('image/png');
    
//     const today = new Date().toISOString().split('T')[0];
//     const link = document.createElement('a');
//     link.href = imgData;
//     link.download = `factory-${factory.toLowerCase()}-stock-${today}.png`;
//     link.click();
    
//     setSnackbar({ open: true, message: `${factoryName} stock exported`, severity: 'success' });
//   } catch (error) {
//     console.error('Error exporting image:', error);
//     setSnackbar({ open: true, message: `Error exporting image: ${error.message}`, severity: 'error' });
//   }
// };

//   const getProductsNotInCurrentFactory = async () => {
//     const factory = getCurrentFactory();
//     try {
//       const response = await axios.get(`http://localhost:5000/api/stock/available-products/${factory}`);
//       return response.data;
//     } catch (error) {
//       console.error('Error fetching available products:', error);
//       return [];
//     }
//   };

//   const [availableProducts, setAvailableProducts] = useState([]);

//   useEffect(() => {
//     const fetchAvailableProducts = async () => {
//       const products = await getProductsNotInCurrentFactory();
//       setAvailableProducts(products);
//     };
//     fetchAvailableProducts();
//   }, [tabValue]);

//   return (
//     <Box>
//       <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
//         <Typography variant="h4">Stock Management</Typography>
//         <Box>
//           <Button
//             variant="outlined"
//             startIcon={<ImageIcon />}
//             onClick={exportToImage}
//             sx={{ mr: 2 }}
//           >
//             Export {tabValue === 0 ? 'Factory R' : 'Factory S'} Image
//           </Button>
//           <Button
//             variant="contained"
//             startIcon={<AddIcon />}
//             onClick={() => {
//               setFormData({ product_id: '', available_bags: 0, factory: getCurrentFactory() });
//               setOpenDialog(true);
//             }}
//           >
//             Add Stock to {tabValue === 0 ? 'Factory R' : 'Factory S'}
//           </Button>
//         </Box>
//       </Box>

//       <Paper sx={{ mb: 3 }}>
//         <Tabs value={tabValue} onChange={(e, newValue) => setTabValue(newValue)}>
//           <Tab label="Factory R" />
//           <Tab label="Factory S" />
//         </Tabs>
//       </Paper>

//       <Box id={`factory-${getCurrentFactory()}-table`}>
//         <Card sx={{ mb: 2, p: 2, textAlign: 'center', bgcolor: 'primary.light', color: 'white' }}>
//           <Typography variant="h5">
//             {tabValue === 0 ? 'Factory R' : 'Factory S'} Stock Report
//           </Typography>
//           <Typography variant="body1">
//             Date: {new Date().toISOString().split('T')[0]}
//           </Typography>
//         </Card>

//         <DragDropContext onDragEnd={onDragEnd}>
//           <Droppable droppableId="stock-items">
//             {(provided) => (
//               <TableContainer 
//                 component={Paper}
//                 ref={provided.innerRef}
//                 {...provided.droppableProps}
//               >
//                 <Table>
//                   <TableHead>
//                     <TableRow>
//                       <TableCell width={50}></TableCell>
//                       <TableCell>Product Name</TableCell>
//                       <TableCell>Available Bags</TableCell>
//                       <TableCell>Weight per Bag (kg)</TableCell>
//                       <TableCell>Total Weight (kg)</TableCell>
//                       <TableCell>Actions</TableCell>
//                     </TableRow>
//                   </TableHead>
//                   <TableBody>
//                     {getCurrentStock().map((item, index) => (
//                       <Draggable key={item.id} draggableId={item.id.toString()} index={index}>
//                         {(provided) => (
//                           <TableRow
//                             ref={provided.innerRef}
//                             {...provided.draggableProps}
//                             {...provided.dragHandleProps}
//                           >
//                             <TableCell>
//                               <DragIcon />
//                             </TableCell>
//                             <TableCell>{item.product_name}</TableCell>
//                             <TableCell>
//                               <Chip 
//                                 label={`${item.available_bags} bags`}
//                                 color={
//                                   item.available_bags <= 100 ? 'error' :
//                                   item.available_bags <= 200 ? 'warning' : 'success'
//                                 }
//                               />
//                             </TableCell>
//                             <TableCell>{item.weight_per_bag_kg} kg</TableCell>
//                             <TableCell>
//                               {(item.available_bags * item.weight_per_bag_kg).toFixed(2)} kg
//                             </TableCell>
//                             <TableCell>
//                               <IconButton onClick={() => handleEdit(item)}>
//                                 <EditIcon />
//                               </IconButton>
//                               <IconButton onClick={() => handleDelete(item.id)}>
//                                 <DeleteIcon />
//                               </IconButton>
//                             </TableCell>
//                           </TableRow>
//                         )}
//                       </Draggable>
//                     ))}
//                     {provided.placeholder}
//                   </TableBody>
//                 </Table>
//               </TableContainer>
//             )}
//           </Droppable>
//         </DragDropContext>
//       </Box>

//       {/* Available Products for current factory */}
//       {availableProducts.length > 0 && (
//         <Card sx={{ mt: 3 }}>
//           <CardContent>
//             <Typography variant="h6" gutterBottom>
//               Products Available to Add to {tabValue === 0 ? 'Factory R' : 'Factory S'}
//             </Typography>
//             <TableContainer component={Paper}>
//               <Table size="small">
//                 <TableHead>
//                   <TableRow>
//                     <TableCell>Product Name</TableCell>
//                     <TableCell>Weight per Bag (kg)</TableCell>
//                     <TableCell>Action</TableCell>
//                   </TableRow>
//                 </TableHead>
//                 <TableBody>
//                   {availableProducts.map((product) => (
//                     <TableRow key={product.id}>
//                       <TableCell>{product.name}</TableCell>
//                       <TableCell>{product.weight_per_bag_kg} kg</TableCell>
//                       <TableCell>
//                         <Button
//                           size="small"
//                           onClick={() => {
//                             setFormData({ 
//                               product_id: product.id, 
//                               available_bags: 0, 
//                               factory: getCurrentFactory() 
//                             });
//                             setOpenDialog(true);
//                           }}
//                         >
//                           Add to {tabValue === 0 ? 'Factory R' : 'Factory S'}
//                         </Button>
//                       </TableCell>
//                     </TableRow>
//                   ))}
//                 </TableBody>
//               </Table>
//             </TableContainer>
//           </CardContent>
//         </Card>
//       )}

//       {/* Add/Edit Dialog */}
//       <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="sm" fullWidth>
//         <DialogTitle>
//           {editingItem ? 'Edit Stock' : `Add Stock to ${tabValue === 0 ? 'Factory R' : 'Factory S'}`}
//         </DialogTitle>
//         <DialogContent>
//           <Box display="flex" flexDirection="column" gap={2} mt={1}>
//             <TextField
//               select
//               label="Product"
//               value={formData.product_id}
//               onChange={(e) => setFormData({ ...formData, product_id: e.target.value })}
//               SelectProps={{
//                 native: true,
//               }}
//               required
//             >
//               <option value="">Select Product</option>
//               {products.map((product) => (
//                 <option key={product.id} value={product.id}>
//                   {product.name}
//                 </option>
//               ))}
//             </TextField>
//             <TextField
//               label="Available Bags"
//               type="number"
//               value={formData.available_bags}
//               onChange={(e) => setFormData({ ...formData, available_bags: parseInt(e.target.value) || 0 })}
//               required
//             />
//           </Box>
//         </DialogContent>
//         <DialogActions>
//           <Button onClick={() => setOpenDialog(false)}>Cancel</Button>
//           <Button onClick={handleSubmit} variant="contained">
//             {editingItem ? 'Update' : 'Add'}
//           </Button>
//         </DialogActions>
//       </Dialog>

//       <Snackbar
//         open={snackbar.open}
//         autoHideDuration={3000}
//         onClose={() => setSnackbar({ ...snackbar, open: false })}
//       >
//         <Alert severity={snackbar.severity} sx={{ width: '100%' }}>
//           {snackbar.message}
//         </Alert>
//       </Snackbar>
//     </Box>
//   );
// }

// export default Stock;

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
  Tab,
  Tabs,
  Chip,
  Card,
  CardContent,
  Snackbar,
  Alert,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Image as ImageIcon,
  DragIndicator as DragIcon,
} from '@mui/icons-material';
import { DragDropContext, Droppable, Draggable } from 'react-beautiful-dnd';
import axios from 'axios';
import html2canvas from 'html2canvas';

function Stock() {
  const [tabValue, setTabValue] = useState(0);
  const [products, setProducts] = useState([]);
  const [factoryRStock, setFactoryRStock] = useState([]);
  const [factorySStock, setFactorySStock] = useState([]);
  const [openDialog, setOpenDialog] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState({
    product_id: '',
    available_bags: 0,
    factory: 'R'
  });
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const [availableProducts, setAvailableProducts] = useState([]);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    fetchProducts();
    fetchFactoryRStock();
    fetchFactorySStock();
  }, []);

  useEffect(() => {
    const fetchAvailableProducts = async () => {
      const products = await getProductsNotInCurrentFactory();
      setAvailableProducts(products);
    };
    fetchAvailableProducts();
  }, [tabValue]);

  const fetchProducts = async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/products');
      setProducts(response.data);
    } catch (error) {
      console.error('Error fetching products:', error);
    }
  };

  const fetchFactoryRStock = async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/stock/factory/R');
      setFactoryRStock(response.data);
    } catch (error) {
      console.error('Error fetching Factory R stock:', error);
    }
  };

  const fetchFactorySStock = async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/stock/factory/S');
      setFactorySStock(response.data);
    } catch (error) {
      console.error('Error fetching Factory S stock:', error);
    }
  };

  const getCurrentFactory = () => {
    return tabValue === 0 ? 'R' : 'S';
  };

  const getCurrentStock = () => {
    return tabValue === 0 ? factoryRStock : factorySStock;
  };

  const refreshCurrentStock = () => {
    if (tabValue === 0) {
      fetchFactoryRStock();
    } else {
      fetchFactorySStock();
    }
  };

  const handleSubmit = async () => {
    try {
      const factory = getCurrentFactory();
      const stockData = { ...formData, factory };

      if (editingItem) {
        await axios.put(`http://localhost:5000/api/stock/${editingItem.id}`, stockData);
        setSnackbar({ open: true, message: `Factory ${factory} stock updated`, severity: 'success' });
      } else {
        await axios.post('http://localhost:5000/api/stock', stockData);
        setSnackbar({ open: true, message: `Stock added to Factory ${factory}`, severity: 'success' });
      }
      
      setOpenDialog(false);
      setEditingItem(null);
      setFormData({ product_id: '', available_bags: 0, factory });
      refreshCurrentStock();
    } catch (error) {
      setSnackbar({ open: true, message: 'Error saving stock', severity: 'error' });
      console.error('Error saving stock:', error);
    }
  };

  const handleEdit = (item) => {
    setEditingItem(item);
    setFormData({
      product_id: item.product_id,
      available_bags: item.available_bags,
      factory: item.factory
    });
    setOpenDialog(true);
  };

  const handleDelete = async (id) => {
    const factory = getCurrentFactory();
    if (window.confirm(`Are you sure you want to delete this stock from Factory ${factory}?`)) {
      try {
        await axios.delete(`http://localhost:5000/api/stock/${id}`);
        setSnackbar({ open: true, message: `Stock deleted from Factory ${factory}`, severity: 'success' });
        refreshCurrentStock();
      } catch (error) {
        setSnackbar({ open: true, message: 'Error deleting stock', severity: 'error' });
        console.error('Error deleting stock:', error);
      }
    }
  };

  const onDragStart = () => {
    setIsDragging(true);
  };

  const onDragEnd = async (result) => {
    setIsDragging(false);
    
    if (!result.destination) return;

    const factory = getCurrentFactory();
    const currentStock = getCurrentStock();
    
    // Create a new array instead of mutating the existing one
    const items = Array.from(currentStock);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);

    try {
      // Update the backend first
      await axios.put(`http://localhost:5000/api/stock/sort/update/${factory}`, {
        sortedStock: items
      });
      
      // Then update the local state
      if (factory === 'R') {
        setFactoryRStock(items);
      } else {
        setFactorySStock(items);
      }
      
      setSnackbar({ open: true, message: 'Order updated successfully', severity: 'success' });
    } catch (error) {
      console.error('Error updating sort order:', error);
      setSnackbar({ open: true, message: 'Error updating order', severity: 'error' });
    }
  };

  const exportToImage = async () => {
    const factory = getCurrentFactory();
    const factoryName = factory === 'R' ? 'Factory R' : 'Factory S';
    const currentStock = getCurrentStock();
    const today = new Date().toISOString().split('T')[0];

    try {
      // Create a simplified HTML structure for export
      let html = `
        <div style="padding: 20px; background: white; font-family: Arial, sans-serif; width: 800px;">
          <h2 style="text-align: center; margin-bottom: 10px; color: #333;">${factoryName} Stock Report</h2>
          <p style="text-align: center; margin-bottom: 20px; color: #666;">Date: ${today}</p>
          <table border="1" cellpadding="10" cellspacing="0" style="border-collapse: collapse; width: 100%;">
            <thead>
              <tr style="background: #f5f5f5;">
                <th style="padding: 10px; text-align: left; border: 1px solid #ddd;">Product Name</th>
                <th style="padding: 10px; text-align: left; border: 1px solid #ddd;">Available Bags</th>
                <th style="padding: 10px; text-align: left; border: 1px solid #ddd;">Weight per Bag (kg)</th>
                <th style="padding: 10px; text-align: left; border: 1px solid #ddd;">Total Weight (kg)</th>
              </tr>
            </thead>
            <tbody>
      `;

      currentStock.forEach(item => {
        const totalWeight = (item.available_bags * item.weight_per_bag_kg).toFixed(2);
        // Determine chip color based on quantity
        let chipColor = '#4caf50'; // green
        let textColor = '#ffffff';
        if (item.available_bags <= 100) {
          chipColor = '#f44336'; // red
        } else if (item.available_bags <= 200) {
          chipColor = '#ff9800'; // orange
          textColor = '#000000'; // black text for orange background
        }
        
        html += `
          <tr>
            <td style="padding: 10px; border: 1px solid #ddd;">${item.product_name}</td>
            <td style="padding: 10px; border: 1px solid #ddd;">
              <span style="display: inline-block; padding: 6px 16px; border-radius: 16px; background-color: ${chipColor}; color: ${textColor}; font-weight: bold; font-size: 14px;">
                ${item.available_bags} bags
              </span>
            </td>
            <td style="padding: 10px; border: 1px solid #ddd;">${item.weight_per_bag_kg} kg</td>
            <td style="padding: 10px; border: 1px solid #ddd; font-weight: bold;">${totalWeight} kg</td>
          </tr>
        `;
      });

      html += `
            </tbody>
          </table>
        </div>
      `;

      // Create temporary container
      const tempContainer = document.createElement('div');
      tempContainer.innerHTML = html;
      tempContainer.style.position = 'absolute';
      tempContainer.style.left = '-9999px';
      document.body.appendChild(tempContainer);

      const canvas = await html2canvas(tempContainer, {
        backgroundColor: '#ffffff',
        scale: 2,
        useCORS: true,
        logging: false,
      });

      document.body.removeChild(tempContainer);

      const imgData = canvas.toDataURL('image/png');
      
      const link = document.createElement('a');
      link.href = imgData;
      link.download = `factory-${factory.toLowerCase()}-stock-${today}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      setSnackbar({ open: true, message: `${factoryName} stock exported`, severity: 'success' });
    } catch (error) {
      console.error('Error exporting image:', error);
      setSnackbar({ open: true, message: 'Error exporting image', severity: 'error' });
    }
  };

  const getProductsNotInCurrentFactory = async () => {
    const factory = getCurrentFactory();
    try {
      const response = await axios.get(`http://localhost:5000/api/stock/available-products/${factory}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching available products:', error);
      return [];
    }
  };

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4">Stock Management</Typography>
        <Box>
          <Button
            variant="outlined"
            startIcon={<ImageIcon />}
            onClick={exportToImage}
            sx={{ mr: 2 }}
          >
            Export {tabValue === 0 ? 'Factory R' : 'Factory S'} Image
          </Button>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => {
              setFormData({ product_id: '', available_bags: 0, factory: getCurrentFactory() });
              setOpenDialog(true);
            }}
          >
            Add Stock to {tabValue === 0 ? 'Factory R' : 'Factory S'}
          </Button>
        </Box>
      </Box>

      <Paper sx={{ mb: 3 }}>
        <Tabs value={tabValue} onChange={(e, newValue) => setTabValue(newValue)}>
          <Tab label="Factory R" />
          <Tab label="Factory S" />
        </Tabs>
      </Paper>

      <Box id={`factory-${tabValue === 0 ? 'R' : 'S'}-table`}>
        <Card sx={{ mb: 2, p: 2, textAlign: 'center', bgcolor: 'primary.light', color: 'white' }}>
          <Typography variant="h5">
            {tabValue === 0 ? 'Factory R' : 'Factory S'} Stock Report
          </Typography>
          <Typography variant="body1">
            Date: {new Date().toISOString().split('T')[0]}
          </Typography>
        </Card>

        <DragDropContext onDragStart={onDragStart} onDragEnd={onDragEnd}>
          <Droppable droppableId={`stock-${getCurrentFactory()}`}>
            {(provided, snapshot) => (
              <TableContainer 
                component={Paper}
                ref={provided.innerRef}
                {...provided.droppableProps}
              >
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell width={50}></TableCell>
                      <TableCell>Product Name</TableCell>
                      <TableCell>Available Bags</TableCell>
                      <TableCell>Weight per Bag (kg)</TableCell>
                      <TableCell>Total Weight (kg)</TableCell>
                      <TableCell>Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {getCurrentStock().map((item, index) => (
                      <Draggable 
                        key={item.id} 
                        draggableId={`item-${item.id}-${getCurrentFactory()}`}
                        index={index}
                        isDragDisabled={isDragging}
                      >
                        {(provided, snapshot) => (
                          <TableRow
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            {...provided.dragHandleProps}
                            style={{
                              ...provided.draggableProps.style,
                              backgroundColor: snapshot.isDragging ? 'rgba(0, 0, 0, 0.04)' : 'inherit',
                            }}
                          >
                            <TableCell>
                              <DragIcon />
                            </TableCell>
                            <TableCell>{item.product_name}</TableCell>
                            <TableCell>
                              <Chip 
                                label={`${item.available_bags} bags`}
                                color={
                                  item.available_bags <= 100 ? 'error' :
                                  item.available_bags <= 200 ? 'warning' : 'success'
                                }
                                sx={{
                                  fontWeight: 'bold',
                                  color: item.available_bags <= 200 ? '#000000' : '#ffffff'
                                }}
                              />
                            </TableCell>
                            <TableCell>{item.weight_per_bag_kg} kg</TableCell>
                            <TableCell>
                              {(item.available_bags * item.weight_per_bag_kg).toFixed(2)} kg
                            </TableCell>
                            <TableCell>
                              <IconButton onClick={() => handleEdit(item)}>
                                <EditIcon />
                              </IconButton>
                              <IconButton onClick={() => handleDelete(item.id)}>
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
      </Box>

      {/* Available Products for current factory */}
      {availableProducts.length > 0 && (
        <Card sx={{ mt: 3 }}>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Products Available to Add to {tabValue === 0 ? 'Factory R' : 'Factory S'}
            </Typography>
            <TableContainer component={Paper}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Product Name</TableCell>
                    <TableCell>Weight per Bag (kg)</TableCell>
                    <TableCell>Action</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {availableProducts.map((product) => (
                    <TableRow key={product.id}>
                      <TableCell>{product.name}</TableCell>
                      <TableCell>{product.weight_per_bag_kg} kg</TableCell>
                      <TableCell>
                        <Button
                          size="small"
                          onClick={() => {
                            setFormData({ 
                              product_id: product.id, 
                              available_bags: 0, 
                              factory: getCurrentFactory() 
                            });
                            setOpenDialog(true);
                          }}
                        >
                          Add to {tabValue === 0 ? 'Factory R' : 'Factory S'}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </CardContent>
        </Card>
      )}

      {/* Add/Edit Dialog */}
      <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          {editingItem ? 'Edit Stock' : `Add Stock to ${tabValue === 0 ? 'Factory R' : 'Factory S'}`}
        </DialogTitle>
        <DialogContent>
          <Box display="flex" flexDirection="column" gap={2} mt={1}>
            <TextField
              select
              label="Product"
              value={formData.product_id}
              onChange={(e) => setFormData({ ...formData, product_id: e.target.value })}
              SelectProps={{
                native: true,
              }}
              required
            >
              <option value="">Select Product</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name}
                </option>
              ))}
            </TextField>
            <TextField
              label="Available Bags"
              type="number"
              value={formData.available_bags}
              onChange={(e) => setFormData({ ...formData, available_bags: parseInt(e.target.value) || 0 })}
              required
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDialog(false)}>Cancel</Button>
          <Button onClick={handleSubmit} variant="contained">
            {editingItem ? 'Update' : 'Add'}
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

export default Stock;