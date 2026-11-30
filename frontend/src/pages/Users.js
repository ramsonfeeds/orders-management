import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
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
  Typography,
} from '@mui/material';
import api from '../services/api';

function Users() {
  const [users, setUsers] = useState([]);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

  const fetchUsers = async () => {
    try {
      const response = await api.getUsers();
      setUsers(response.data || []);
    } catch (error) {
      setSnackbar({ open: true, message: error.response?.data?.error || 'Failed to fetch users', severity: 'error' });
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const approveUser = async (userId, role) => {
    try {
      await api.approveUser(userId, { role });
      setSnackbar({ open: true, message: 'User approved', severity: 'success' });
      fetchUsers();
    } catch (error) {
      setSnackbar({ open: true, message: error.response?.data?.error || 'Approval failed', severity: 'error' });
    }
  };

  const rejectUser = async (userId) => {
    try {
      await api.rejectUser(userId);
      setSnackbar({ open: true, message: 'User rejected', severity: 'success' });
      fetchUsers();
    } catch (error) {
      setSnackbar({ open: true, message: error.response?.data?.error || 'Reject failed', severity: 'error' });
    }
  };

  const updateRole = async (userId, role) => {
    try {
      await api.updateUserRole(userId, { role });
      setSnackbar({ open: true, message: 'Role updated', severity: 'success' });
      fetchUsers();
    } catch (error) {
      setSnackbar({ open: true, message: error.response?.data?.error || 'Role update failed', severity: 'error' });
    }
  };

  return (
    <Box>
      <Typography variant="h4" gutterBottom>User Access</Typography>
      <TableContainer component={Paper} sx={{ maxHeight: '72vh' }}>
        <Table stickyHeader size="small">
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Email</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Role</TableCell>
              <TableCell>Requested</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {users.map((user) => (
              <TableRow key={user.id}>
                <TableCell>{user.name || '-'}</TableCell>
                <TableCell>{user.email}</TableCell>
                <TableCell><Chip size="small" label={user.status} /></TableCell>
                <TableCell>
                  {user.status === 'approved' ? (
                    <Select
                      size="small"
                      value={user.role}
                      onChange={(e) => updateRole(user.id, e.target.value)}
                    >
                      <MenuItem value="user">User</MenuItem>
                      <MenuItem value="admin">Admin</MenuItem>
                      <MenuItem value="superadmin">SuperAdmin</MenuItem>
                    </Select>
                  ) : (
                    user.role
                  )}
                </TableCell>
                <TableCell>{new Date(user.created_at).toLocaleString()}</TableCell>
                <TableCell align="right">
                  {user.status === 'pending' && (
                    <>
                      <Button size="small" onClick={() => approveUser(user.id, 'user')}>Approve User</Button>
                      <Button size="small" onClick={() => approveUser(user.id, 'admin')}>Approve Admin</Button>
                      <Button size="small" onClick={() => rejectUser(user.id)} color="error">Reject</Button>
                    </>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Snackbar open={snackbar.open} autoHideDuration={3000} onClose={() => setSnackbar((s) => ({ ...s, open: false }))}>
        <Alert severity={snackbar.severity}>{snackbar.message}</Alert>
      </Snackbar>
    </Box>
  );
}

export default Users;
