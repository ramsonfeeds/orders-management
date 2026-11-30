import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  IconButton,
  InputAdornment,
  Paper,
  Snackbar,
  Tab,
  Tabs,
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
} from '@mui/material';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  History as HistoryIcon,
  Image as ImageIcon,
  Refresh as RefreshIcon,
  Search as SearchIcon,
} from '@mui/icons-material';
import api from '../services/api';
import { exportElementAsImage } from '../utils/exportImage';

const QUALITY_OPTIONS = ['Good', 'Bad', 'Sand', 'Low Sand', 'High sand', 'No sand', 'Husk type', 'Flour Type', 'Bug husk', 'Small Husk'];

function RawMaterialStock() {
  const [tab, setTab] = useState(0);
  const [materials, setMaterials] = useState([]);
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState({ open: false, type: 'add', material: null });
  const [historyDialog, setHistoryDialog] = useState({ open: false, material: null, rows: [] });
  const [inwardDialog, setInwardDialog] = useState({ open: false, rows: [] });
  const [inwardForm, setInwardForm] = useState({ material: null, name: '', bags: '', supplier: '', purchase_rate: '', qualities: [], notes: '' });
  const [bulkDialog, setBulkDialog] = useState({ open: false, ids: [], entries: {}, reason: '' });
  const [formData, setFormData] = useState({ name: '', quantity: 0, unit: 'kg', min_threshold: 0, supplier: '', purchase_rate: 0, qualities: [], notes: '' });
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

  const factory = tab === 0 ? 'R' : 'S';

  useEffect(() => {
    fetchMaterials();
  }, [tab]);

  const fetchMaterials = async () => {
    try {
      const response = await api.getRawMaterials(factory);
      setMaterials(response.data || []);
    } catch {
      setSnackbar({ open: true, message: 'Failed to fetch raw materials', severity: 'error' });
    }
  };

  const filtered = useMemo(() => {
    if (!search) return materials;
    const term = search.toLowerCase();
    return materials.filter((m) => m.name.toLowerCase().includes(term) || (m.supplier || '').toLowerCase().includes(term));
  }, [materials, search]);

  const stats = useMemo(() => ({
    totalItems: materials.length,
    totalQuantity: materials.reduce((s, m) => s + (m.quantity || 0), 0),
    lowStockItems: materials.filter((m) => (m.quantity || 0) <= (m.min_threshold || 0)).length,
  }), [materials]);

  const getStatus = (m) => {
    if (m.quantity <= m.min_threshold) return { text: 'Low', color: '#d32f2f' };
    if (m.quantity <= m.min_threshold * 2) return { text: 'Moderate', color: '#ed6c02' };
    return { text: 'Good', color: '#2e7d32' };
  };

  const openAdd = () => {
    setDialog({ open: true, type: 'add', material: null });
    setFormData({ name: '', quantity: 0, unit: 'kg', min_threshold: 0, supplier: '', purchase_rate: 0, qualities: [], notes: '' });
  };

  const openEdit = (material) => {
    setDialog({ open: true, type: 'edit', material });
    setFormData({
      name: material.name,
      quantity: material.quantity,
      unit: material.unit,
      min_threshold: material.min_threshold,
      supplier: material.supplier || '',
      purchase_rate: material.purchase_rate || 0,
      qualities: (material.qualities || '').split(',').filter(Boolean),
      notes: material.notes || '',
    });
  };

  const saveMaterial = async () => {
    if (!formData.name) {
      setSnackbar({ open: true, message: 'Material name required', severity: 'warning' });
      return;
    }

    const payload = { ...formData, factory };

    try {
      if (dialog.type === 'edit') {
        await api.updateRawMaterial(dialog.material.id, payload);
      } else {
        await api.createRawMaterial(payload);
      }
      setDialog({ open: false, type: 'add', material: null });
      fetchMaterials();
      setSnackbar({ open: true, message: 'Saved successfully', severity: 'success' });
    } catch (err) {
      setSnackbar({ open: true, message: err.response?.data?.error || 'Save failed', severity: 'error' });
    }
  };

  const removeMaterial = async (id) => {
    if (!window.confirm('Delete this material?')) return;
    try {
      await api.deleteRawMaterial(id);
      fetchMaterials();
      setSnackbar({ open: true, message: 'Deleted', severity: 'success' });
    } catch {
      setSnackbar({ open: true, message: 'Delete failed', severity: 'error' });
    }
  };

  const openHistory = async (material) => {
    try {
      const response = await api.getRawMaterialHistory(material.id);
      setHistoryDialog({ open: true, material, rows: response.data || [] });
    } catch {
      setSnackbar({ open: true, message: 'History fetch failed', severity: 'error' });
    }
  };

  const exportTab = async () => {
    await exportElementAsImage(`raw-material-table-${factory}`, `raw-material-${factory}-${Date.now()}.png`);
  };

  const openInward = async () => {
    try {
      const response = await api.getRawMaterialInward(factory);
      setInwardDialog({ open: true, rows: response.data || [] });
      setInwardForm({ material: null, name: '', bags: '', supplier: '', purchase_rate: '', qualities: [], notes: '' });
    } catch {
      setSnackbar({ open: true, message: 'Inward history fetch failed', severity: 'error' });
    }
  };

  const saveInward = async () => {
    const name = inwardForm.material?.name || inwardForm.name;
    if (!name || Number(inwardForm.bags || 0) <= 0) {
      setSnackbar({ open: true, message: 'Choose material and enter bags', severity: 'warning' });
      return;
    }

    try {
      await api.createRawMaterialInward({
        factory,
        material_id: inwardForm.material?.id,
        name,
        bags: Number(inwardForm.bags || 0),
        supplier: inwardForm.supplier,
        purchase_rate: Number(inwardForm.purchase_rate || 0),
        qualities: inwardForm.qualities,
        notes: inwardForm.notes,
      });
      const response = await api.getRawMaterialInward(factory);
      setInwardDialog({ open: true, rows: response.data || [] });
      setInwardForm({ material: null, name: '', bags: '', supplier: '', purchase_rate: '', qualities: [], notes: '' });
      fetchMaterials();
      setSnackbar({ open: true, message: 'Inward saved', severity: 'success' });
    } catch (err) {
      setSnackbar({ open: true, message: err.response?.data?.error || 'Inward save failed', severity: 'error' });
    }
  };

  const applyBulkAdjust = async () => {
    try {
      await Promise.all(
        bulkDialog.ids.map((id) => {
          const material = materials.find((item) => item.id === id);
          const entry = bulkDialog.entries[id] || { decrease: 0 };
          const newQuantity = Math.max(0, (material?.quantity || 0) - Number(entry.decrease || 0));
          return api.adjustRawMaterial(id, {
            newQuantity,
            reason: bulkDialog.reason || 'Bulk raw material adjustment',
          });
        })
      );
      setBulkDialog({ open: false, ids: [], entries: {}, reason: '' });
      fetchMaterials();
      setSnackbar({ open: true, message: 'Bulk adjustment saved', severity: 'success' });
    } catch (error) {
      setSnackbar({ open: true, message: error.response?.data?.error || 'Bulk adjustment failed', severity: 'error' });
    }
  };

  return (
    <Box>
      <Typography variant="h4" gutterBottom>Raw Material Stock</Typography>
      <Paper sx={{ mb: 2 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)}>
          <Tab label="R" />
          <Tab label="S" />
        </Tabs>
      </Paper>

      <Box display="flex" gap={1} mb={2}>
        <Button variant="outlined" startIcon={<RefreshIcon />} onClick={fetchMaterials}>Refresh</Button>
        <Button variant="outlined" startIcon={<ImageIcon />} onClick={exportTab}>Export {factory}</Button>
        <Button variant="outlined" onClick={openInward}>Track Inward Data</Button>
        <Button variant="outlined" onClick={() => setBulkDialog({ open: true, ids: [], entries: {}, reason: '' })}>Reduce Consumed Bags</Button>
        <Button variant="contained" startIcon={<AddIcon />} onClick={openAdd}>Add Material</Button>
      </Box>

      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid item xs={12} md={4}><Card><CardContent><Typography>Total Items</Typography><Typography variant="h5">{stats.totalItems}</Typography></CardContent></Card></Grid>
        <Grid item xs={12} md={4}><Card><CardContent><Typography>Total Quantity</Typography><Typography variant="h5">{stats.totalQuantity}</Typography></CardContent></Card></Grid>
        <Grid item xs={12} md={4}><Card><CardContent><Typography>Low Stock</Typography><Typography variant="h5" color="error">{stats.lowStockItems}</Typography></CardContent></Card></Grid>
      </Grid>

      <Paper sx={{ p: 2, mb: 2 }}>
        <TextField
          fullWidth
          size="small"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search material or supplier"
          InputProps={{
            startAdornment: (
              <InputAdornment position="start"><SearchIcon /></InputAdornment>
            ),
          }}
        />
      </Paper>

      <TableContainer component={Paper} id={`raw-material-table-${factory}`} sx={{ maxHeight: '72vh' }}>
        <Table stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell align="right">Qty</TableCell>
              <TableCell>Unit</TableCell>
              <TableCell align="right">Min</TableCell>
              <TableCell>Supplier</TableCell>
              <TableCell align="right">Rate</TableCell>
              <TableCell>Quality</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filtered.map((m) => {
              const status = getStatus(m);
              return (
                <TableRow key={m.id}>
                  <TableCell>{m.name}</TableCell>
                  <TableCell align="right">{m.quantity}</TableCell>
                  <TableCell>{m.unit}</TableCell>
                  <TableCell align="right">{m.min_threshold}</TableCell>
                  <TableCell>{m.supplier || '-'}</TableCell>
                  <TableCell align="right">{m.purchase_rate || 0}</TableCell>
                  <TableCell>
                    {(m.qualities || '').split(',').filter(Boolean).map((quality) => (
                      <Chip key={quality} label={quality} size="small" sx={{ mr: 0.5, mb: 0.5 }} />
                    ))}
                  </TableCell>
                  <TableCell><Typography sx={{ color: status.color, fontWeight: 700 }}>{status.text}</Typography></TableCell>
                  <TableCell>
                    <Tooltip title="Edit"><IconButton onClick={() => openEdit(m)}><EditIcon /></IconButton></Tooltip>
                    <Tooltip title="Delete"><IconButton onClick={() => removeMaterial(m.id)}><DeleteIcon /></IconButton></Tooltip>
                    <Tooltip title="History"><IconButton onClick={() => openHistory(m)}><HistoryIcon /></IconButton></Tooltip>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={dialog.open} onClose={() => setDialog({ open: false, type: 'add', material: null })} maxWidth="sm" fullWidth>
        <DialogTitle>{dialog.type === 'edit' ? 'Edit Material' : `Add Material (${factory})`}</DialogTitle>
        <DialogContent>
          <TextField fullWidth label="Name" sx={{ mt: 1, mb: 2 }} value={formData.name} onChange={(e) => setFormData((f) => ({ ...f, name: e.target.value }))} />
          <Grid container spacing={1}>
            <Grid item xs={8}><TextField fullWidth label="Quantity" type="number" value={formData.quantity} onChange={(e) => setFormData((f) => ({ ...f, quantity: Number(e.target.value) || 0 }))} /></Grid>
            <Grid item xs={4}><TextField fullWidth label="Unit" value={formData.unit} onChange={(e) => setFormData((f) => ({ ...f, unit: e.target.value }))} /></Grid>
          </Grid>
          <TextField fullWidth sx={{ mt: 2 }} label="Minimum Threshold" type="number" value={formData.min_threshold} onChange={(e) => setFormData((f) => ({ ...f, min_threshold: Number(e.target.value) || 0 }))} />
          <TextField fullWidth sx={{ mt: 2 }} label="Supplier" value={formData.supplier} onChange={(e) => setFormData((f) => ({ ...f, supplier: e.target.value }))} />
          <TextField fullWidth sx={{ mt: 2 }} label="Rate" type="number" value={formData.purchase_rate} onChange={(e) => setFormData((f) => ({ ...f, purchase_rate: Number(e.target.value) || 0 }))} />
          <Autocomplete
            multiple
            disableCloseOnSelect
            options={QUALITY_OPTIONS}
            value={formData.qualities}
            onChange={(_, value) => setFormData((f) => ({ ...f, qualities: value }))}
            renderInput={(params) => <TextField {...params} sx={{ mt: 2 }} label="Quality" />}
          />
          <TextField fullWidth sx={{ mt: 2 }} label="Notes" multiline rows={3} value={formData.notes} onChange={(e) => setFormData((f) => ({ ...f, notes: e.target.value }))} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog({ open: false, type: 'add', material: null })}>Cancel</Button>
          <Button variant="contained" onClick={saveMaterial}>Save</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={historyDialog.open} onClose={() => setHistoryDialog({ open: false, material: null, rows: [] })} maxWidth="md" fullWidth>
        <DialogTitle>History - {historyDialog.material?.name}</DialogTitle>
        <DialogContent>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Date</TableCell>
                <TableCell align="right">Previous</TableCell>
                <TableCell align="right">New</TableCell>
                <TableCell>Reason</TableCell>
                <TableCell>By</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {historyDialog.rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{new Date(r.created_at).toLocaleString()}</TableCell>
                  <TableCell align="right">{r.previous_quantity}</TableCell>
                  <TableCell align="right">{r.new_quantity}</TableCell>
                  <TableCell>{r.reason}</TableCell>
                  <TableCell>{r.adjusted_by}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DialogContent>
        <DialogActions><Button onClick={() => setHistoryDialog({ open: false, material: null, rows: [] })}>Close</Button></DialogActions>
      </Dialog>

      <Dialog open={bulkDialog.open} onClose={() => setBulkDialog({ open: false, ids: [], entries: {}, reason: '' })} maxWidth="md" fullWidth>
        <DialogTitle>Reduce Consumed Raw Materials ({factory})</DialogTitle>
        <DialogContent>
          <Autocomplete
            multiple
            disableCloseOnSelect
            sx={{ mt: 1, mb: 2 }}
            options={materials}
            getOptionLabel={(option) => `${option.name} (${option.quantity} ${option.unit})`}
            value={materials.filter((material) => bulkDialog.ids.includes(material.id))}
            onChange={(_, value) =>
              setBulkDialog((prev) => ({
                ...prev,
                ids: value.map((item) => item.id),
                entries: value.reduce((acc, item) => ({
                  ...acc,
                  [item.id]: prev.entries[item.id] || { decrease: 0 },
                }), {}),
              }))
            }
            renderInput={(params) => <TextField {...params} label="Available raw materials" />}
          />
          {bulkDialog.ids.map((id) => {
            const material = materials.find((item) => item.id === id);
            const entry = bulkDialog.entries[id] || { increase: 0, decrease: 0 };
            return (
              <Grid container spacing={1} key={id} sx={{ mb: 1 }}>
                <Grid item xs={12} md={4}>
                  <Typography sx={{ pt: 1.5 }}>{material?.name}</Typography>
                </Grid>
                <Grid item xs={12} md={8}>
                  <TextField
                    fullWidth
                    label="Bags Consumed"
                    type="number"
                    value={entry.decrease}
                    onChange={(e) => setBulkDialog((prev) => ({
                      ...prev,
                      entries: {
                        ...prev.entries,
                        [id]: { ...entry, decrease: Number(e.target.value) || 0 },
                      },
                    }))}
                  />
                </Grid>
              </Grid>
            );
          })}
          <TextField
            fullWidth
            label="Reason"
            multiline
            rows={3}
            sx={{ mt: 2 }}
            value={bulkDialog.reason}
            onChange={(e) => setBulkDialog((prev) => ({ ...prev, reason: e.target.value }))}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setBulkDialog({ open: false, ids: [], entries: {}, reason: '' })}>Cancel</Button>
          <Button variant="contained" onClick={applyBulkAdjust}>Reduce Stock</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={inwardDialog.open} onClose={() => setInwardDialog({ open: false, rows: [] })} maxWidth="md" fullWidth>
        <DialogTitle>Raw Material Inward ({factory})</DialogTitle>
        <DialogContent>
          <Grid container spacing={1} sx={{ mt: 0.5, mb: 2 }}>
            <Grid item xs={12} md={6}>
              <Autocomplete
                freeSolo
                options={materials}
                getOptionLabel={(option) => (typeof option === 'string' ? option : option.name)}
                value={inwardForm.material}
                inputValue={inwardForm.name}
                onInputChange={(_, value) => setInwardForm((f) => ({ ...f, name: value }))}
                onChange={(_, value) => setInwardForm((f) => ({
                  ...f,
                  material: typeof value === 'string' ? null : value,
                  name: typeof value === 'string' ? value : (value?.name || ''),
                }))}
                renderInput={(params) => <TextField {...params} label="Material" />}
              />
            </Grid>
            <Grid item xs={12} md={3}>
              <TextField fullWidth type="number" label="Bags Inward" value={inwardForm.bags} onChange={(e) => setInwardForm((f) => ({ ...f, bags: e.target.value }))} />
            </Grid>
            <Grid item xs={12} md={3}>
              <TextField fullWidth type="number" label="Rate" value={inwardForm.purchase_rate} onChange={(e) => setInwardForm((f) => ({ ...f, purchase_rate: e.target.value }))} />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField fullWidth label="Supplier" value={inwardForm.supplier} onChange={(e) => setInwardForm((f) => ({ ...f, supplier: e.target.value }))} />
            </Grid>
            <Grid item xs={12} md={6}>
              <Autocomplete
                multiple
                disableCloseOnSelect
                options={QUALITY_OPTIONS}
                value={inwardForm.qualities}
                onChange={(_, value) => setInwardForm((f) => ({ ...f, qualities: value }))}
                renderInput={(params) => <TextField {...params} label="Quality" />}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField fullWidth multiline rows={2} label="Notes" value={inwardForm.notes} onChange={(e) => setInwardForm((f) => ({ ...f, notes: e.target.value }))} />
            </Grid>
          </Grid>
          <Button variant="contained" onClick={saveInward} sx={{ mb: 2 }}>Save Inward</Button>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Date</TableCell>
                <TableCell>Material</TableCell>
                <TableCell align="right">Bags</TableCell>
                <TableCell>Supplier</TableCell>
                <TableCell align="right">Rate</TableCell>
                <TableCell>Quality</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {inwardDialog.rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{new Date(row.created_at).toLocaleString()}</TableCell>
                  <TableCell>{row.name}</TableCell>
                  <TableCell align="right">{row.bags}</TableCell>
                  <TableCell>{row.supplier || '-'}</TableCell>
                  <TableCell align="right">{row.purchase_rate || 0}</TableCell>
                  <TableCell>{row.qualities || '-'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DialogContent>
        <DialogActions><Button onClick={() => setInwardDialog({ open: false, rows: [] })}>Close</Button></DialogActions>
      </Dialog>

      <Snackbar open={snackbar.open} autoHideDuration={2500} onClose={() => setSnackbar((s) => ({ ...s, open: false }))}>
        <Alert severity={snackbar.severity}>{snackbar.message}</Alert>
      </Snackbar>
    </Box>
  );
}

export default RawMaterialStock;
