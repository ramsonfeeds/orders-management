// frontend/src/pages/Parties.js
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
  Alert,
  Snackbar,
  Tooltip,
  LinearProgress,
  InputAdornment,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Search as SearchIcon,
  Refresh as RefreshIcon,
} from '@mui/icons-material';
import api from '../services/api';

function Parties() {
  const [parties, setParties] = useState([]);
  const [filteredParties, setFilteredParties] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [openDialog, setOpenDialog] = useState(false);
  const [editingParty, setEditingParty] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    keywords: '',
    area: ''
  });
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

  useEffect(() => {
    fetchParties();
  }, []);

  useEffect(() => {
    filterParties();
  }, [parties, searchTerm]);

  const fetchParties = async () => {
    setLoading(true);
    try {
      const response = await api.getParties();
      setParties(response.data);
    } catch (error) {
      console.error('Error fetching parties:', error);
      showSnackbar('Error fetching parties', 'error');
    } finally {
      setLoading(false);
    }
  };

  const showSnackbar = (message, severity) => {
    setSnackbar({ open: true, message, severity });
  };

  const filterParties = () => {
    if (!searchTerm) {
      setFilteredParties(parties);
      return;
    }

    const term = searchTerm.toLowerCase();
    const filtered = parties.filter(party =>
      party.name.toLowerCase().includes(term) ||
      (party.keywords && party.keywords.toLowerCase().includes(term)) ||
      (party.area && party.area.toLowerCase().includes(term))
    );
    setFilteredParties(filtered);
  };

  const handleSubmit = async () => {
    if (!formData.name) {
      showSnackbar('Party name is required', 'warning');
      return;
    }

    try {
      if (editingParty) {
        await api.updateParty(editingParty.id, formData);
        showSnackbar('Party updated successfully', 'success');
      } else {
        await api.createParty(formData);
        showSnackbar('Party created successfully', 'success');
      }
      
      setOpenDialog(false);
      setEditingParty(null);
      setFormData({ name: '', keywords: '', area: '' });
      fetchParties();
    } catch (error) {
      showSnackbar(error.response?.data?.error || 'Error saving party', 'error');
    }
  };

  const handleEdit = (party) => {
    setEditingParty(party);
    setFormData({
      name: party.name,
      keywords: party.keywords || '',
      area: party.area || ''
    });
    setOpenDialog(true);
  };

  const handleDelete = async (partyId) => {
    if (window.confirm('Are you sure you want to delete this party? This may affect existing orders.')) {
      try {
        await api.deleteParty(partyId);
        showSnackbar('Party deleted successfully', 'success');
        fetchParties();
      } catch (error) {
        showSnackbar(error.response?.data?.error || 'Error deleting party', 'error');
      }
    }
  };

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4">Parties Management</Typography>
        <Box>
          <Button
            variant="outlined"
            startIcon={<RefreshIcon />}
            onClick={fetchParties}
            sx={{ mr: 2 }}
          >
            Refresh
          </Button>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => setOpenDialog(true)}
          >
            Add Party
          </Button>
        </Box>
      </Box>

      <Paper sx={{ p: 2, mb: 3 }}>
        <TextField
          fullWidth
          size="small"
          placeholder="Search parties by name, keywords, or area..."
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
      </Paper>

      {loading && <LinearProgress sx={{ mb: 2 }} />}

      <TableContainer component={Paper} sx={{ maxHeight: '72vh' }}>
        <Table stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Keywords</TableCell>
              <TableCell>Area</TableCell>
              <TableCell>Total Orders</TableCell>
              <TableCell align="center">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredParties.map((party) => (
              <TableRow key={party.id}>
                <TableCell>
                  <Typography variant="body1" fontWeight="medium">
                    {party.name}
                  </Typography>
                </TableCell>
                <TableCell>
                  {party.keywords ? (
                    <Box display="flex" gap={0.5} flexWrap="wrap">
                      {party.keywords.split(',').map((keyword, i) => (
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
                <TableCell>
                  {party.area || (
                    <Typography variant="body2" color="textSecondary">
                      Not specified
                    </Typography>
                  )}
                </TableCell>
                <TableCell>
                  <Chip 
                    label={party.order_count || 0}
                    size="small"
                    color="primary"
                    variant="outlined"
                  />
                </TableCell>
                <TableCell align="center">
                  <Tooltip title="Edit Party">
                    <IconButton onClick={() => handleEdit(party)}>
                      <EditIcon />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Delete Party">
                    <IconButton onClick={() => handleDelete(party.id)}>
                      <DeleteIcon />
                    </IconButton>
                  </Tooltip>
                </TableCell>
              </TableRow>
            ))}
            {filteredParties.length === 0 && !loading && (
              <TableRow>
                <TableCell colSpan={5} align="center">
                  <Typography variant="body1" color="textSecondary" py={3}>
                    {searchTerm ? 'No parties match your search' : 'No parties found'}
                  </Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          {editingParty ? 'Edit Party' : 'Add New Party'}
        </DialogTitle>
        <DialogContent>
          <Box display="flex" flexDirection="column" gap={2} mt={1}>
            <TextField
              label="Party Name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
              fullWidth
              autoFocus
            />
            <TextField
              label="Keywords (comma separated)"
              value={formData.keywords}
              onChange={(e) => setFormData({ ...formData, keywords: e.target.value })}
              helperText="Used for Telegram message matching - enter variations of the party name"
              fullWidth
              multiline
              rows={2}
            />
            <TextField
              label="Area/Location"
              value={formData.area}
              onChange={(e) => setFormData({ ...formData, area: e.target.value })}
              helperText="Geographic area for filtering"
              fullWidth
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDialog(false)}>Cancel</Button>
          <Button onClick={handleSubmit} variant="contained">
            {editingParty ? 'Update' : 'Create'}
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

export default Parties;
