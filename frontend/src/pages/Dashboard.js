// frontend/src/pages/Dashboard.js
import React, { useState, useEffect } from 'react';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Alert,
  Chip,
  LinearProgress,
} from '@mui/material';
import {
  ShoppingCart as OrdersIcon,
  Warning as WarningIcon,
} from '@mui/icons-material';
import api from '../services/api';
import { useNavigate } from 'react-router-dom';

function Dashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [shortages, setShortages] = useState([]);
  const [recentOrders, setRecentOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
    // Refresh every 30 seconds
    const interval = setInterval(fetchDashboardData, 30000);
    return () => clearInterval(interval);
  }, []);

  const fetchDashboardData = async () => {
    try {
      const [statsRes, shortagesRes, ordersRes] = await Promise.all([
        api.getDashboardStats(),
        api.getBagShortages(),
        api.getOrders({ limit: 5 })
      ]);
      
      setStats(statsRes.data);
      setShortages(shortagesRes.data);
      setRecentOrders(ordersRes.data.slice(0, 5));
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const statCards = [
    { 
      title: 'Total Orders', 
      value: stats?.total_orders || 0, 
      icon: <OrdersIcon />, 
      color: '#1976d2' 
    },
    { 
      title: 'New Orders', 
      value: stats?.new_orders || 0, 
      icon: <OrdersIcon />, 
      color: '#ed6c02' 
    },
    { 
      title: "Today's Orders", 
      value: stats?.today_orders || 0, 
      icon: <OrdersIcon />, 
      color: '#2e7d32' 
    },
  ];

  if (loading) {
    return (
      <Box>
        <Typography variant="h4" gutterBottom>Dashboard</Typography>
        <LinearProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Manufacturing Dashboard
      </Typography>

      {shortages.length > 0 && (
        <Alert 
          severity="warning" 
          icon={<WarningIcon />}
          sx={{ mb: 3 }}
          action={
            <Chip 
              label={`${shortages.length} item(s) short`} 
              color="error" 
              size="small" 
            />
          }
        >
          <Typography variant="subtitle1" gutterBottom>
            Bag Shortage Warnings
          </Typography>
          {shortages.map((item, index) => (
            <Box key={index} display="flex" alignItems="center" gap={2} mb={1}>
              <Typography variant="body2">
                {item.product_name}: Need {item.bags_needed} bags
              </Typography>
              <Chip 
                label={`${item.shortage_quantity} bags Short`}
                color="error"
                size="small"
              />
              <LinearProgress 
                variant="determinate" 
                value={(item.bags_available / item.bags_needed) * 100}
                sx={{ width: 100, height: 8, borderRadius: 1 }}
              />
            </Box>
          ))}
        </Alert>
      )}

      <Grid container spacing={3} mb={4}>
        {statCards.map((card, index) => (
          <Grid item xs={12} sm={6} md={4} lg={3} key={index}>
            <Card>
              <CardContent>
                <Box display="flex" alignItems="center" justifyContent="space-between">
                  <Box>
                    <Typography color="textSecondary" gutterBottom variant="body2">
                      {card.title}
                    </Typography>
                    <Typography variant="h4">
                      {card.value}
                    </Typography>
                  </Box>
                  <Box sx={{ color: card.color, fontSize: 40 }}>
                    {card.icon}
                  </Box>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Typography variant="h5" gutterBottom>
            Recent Orders
          </Typography>
          <TableContainer component={Paper} sx={{ maxHeight: 360 }}>
            <Table stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell>Order ID</TableCell>
                  <TableCell>Party</TableCell>
                  <TableCell align="right">Total Qty</TableCell>
                  <TableCell>Status</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {recentOrders.map((order) => (
                  <TableRow
                    key={order.id}
                    hover
                    sx={{ cursor: 'pointer' }}
                    onClick={() => navigate('/orders')}
                  >
                    <TableCell>#{order.id}</TableCell>
                    <TableCell>{order.party_name}</TableCell>
                    <TableCell align="right">{order.total_quantity || 0} bags</TableCell>
                    <TableCell>
                      <Chip
                        label={order.status}
                        color={
                          order.status === 'Delivered' ? 'success' :
                          order.status === 'Produced' ? 'info' :
                          order.status === 'New' ? 'primary' : 'default'
                        }
                        size="small"
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Grid>

        <Grid item xs={12} md={6}>
          <Typography variant="h5" gutterBottom>
            Low Stock Products
          </Typography>
          <TableContainer component={Paper} sx={{ maxHeight: 360 }}>
            <Table stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell>Product</TableCell>
                  <TableCell align="right">Stock</TableCell>
                  <TableCell align="right">New Orders</TableCell>
                  <TableCell>Status</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {shortages.slice(0, 5).map((item, index) => (
                  <TableRow
                    key={index}
                    hover
                    sx={{ cursor: 'pointer' }}
                    onClick={() => navigate('/bag-stock')}
                  >
                    <TableCell>{item.product_name}</TableCell>
                    <TableCell align="right">{item.bags_available || 0}</TableCell>
                    <TableCell align="right">{item.bags_needed || 0}</TableCell>
                    <TableCell>
                      <Chip 
                        label="Low Stock"
                        color="error"
                        size="small"
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Grid>
      </Grid>
    </Box>
  );
}

export default Dashboard;
