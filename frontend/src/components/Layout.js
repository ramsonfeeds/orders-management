import React, { useState } from 'react';
import {
  AppBar,
  Box,
  Button,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Tooltip,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import {
  ChevronLeft as CollapseIcon,
  ChevronRight as ExpandIcon,
  Dashboard as DashboardIcon,
  ShoppingCart as OrdersIcon,
  Business as PartiesIcon,
  Inventory as ProductsIcon,
  Factory as FactoryIcon,
  ShoppingBag as BagStockIcon,
  Build as ProductionIcon,
  ReceiptLong as RateIcon,
  Payments as WageIcon,
  AdminPanelSettings as UsersIcon,
  Logout as LogoutIcon,
  Menu as MenuIcon,
} from '@mui/icons-material';
import { useNavigate, useLocation } from 'react-router-dom';

const expandedWidth = 280;
const collapsedWidth = 76;

function Layout({ children, user, onLogout }) {
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const menuItems = [
    { text: 'Dashboard', icon: <DashboardIcon />, path: '/' },
    { text: 'Orders', icon: <OrdersIcon />, path: '/orders' },
    ...(user?.role !== 'user' ? [{ text: 'Production', icon: <ProductionIcon />, path: '/production' }] : []),
    ...(user?.role !== 'user' ? [{ text: 'Wage', icon: <WageIcon />, path: '/wage' }] : []),
    { text: 'Factory Stock', icon: <FactoryIcon />, path: '/factory-stock' },
    { text: 'Bag Stock', icon: <BagStockIcon />, path: '/bag-stock' },
    ...(user?.role !== 'user' ? [{ text: 'Rate', icon: <RateIcon />, path: '/rate' }] : []),
    ...(user?.role === 'superadmin' ? [
      { text: 'Products', icon: <ProductsIcon />, path: '/products' },
      { text: 'Parties', icon: <PartiesIcon />, path: '/parties' },
    ] : []),
    ...(user?.role === 'superadmin' ? [{ text: 'Users', icon: <UsersIcon />, path: '/users' }] : []),
  ];

  const drawerWidth = isMobile ? 0 : (collapsed ? collapsedWidth : expandedWidth);

  const handleNavigate = (path) => {
    navigate(path);
    if (isMobile) setMobileOpen(false);
  };

  const drawerContent = (
    <>
      <Toolbar sx={{ justifyContent: isMobile || collapsed ? 'center' : 'space-between', px: 1 }}>
        {!isMobile && !collapsed && <Typography variant="subtitle1">Navigation</Typography>}
        {!isMobile && (
          <IconButton onClick={() => setCollapsed((value) => !value)}>
            {collapsed ? <ExpandIcon /> : <CollapseIcon />}
          </IconButton>
        )}
      </Toolbar>
      <Divider />
      <List sx={{ pt: 1 }}>
        {menuItems.map((item) => (
          <Tooltip key={item.text} title={!isMobile && collapsed ? item.text : ''} placement="right">
            <ListItemButton
              selected={location.pathname === item.path}
              onClick={() => handleNavigate(item.path)}
              sx={{
                mx: 1,
                mb: 0.5,
                borderRadius: 2,
                justifyContent: !isMobile && collapsed ? 'center' : 'flex-start',
                '&.Mui-selected': {
                  backgroundColor: 'primary.main',
                  color: '#ffffff',
                  '& .MuiListItemIcon-root': { color: '#ffffff' },
                },
              }}
            >
              <ListItemIcon sx={{ minWidth: !isMobile && collapsed ? 'auto' : 40 }}>{item.icon}</ListItemIcon>
              {(isMobile || !collapsed) && <ListItemText primary={item.text} />}
            </ListItemButton>
          </Tooltip>
        ))}
      </List>
    </>
  );

  return (
    <Box sx={{ display: 'flex' }}>
      <AppBar
        position="fixed"
        sx={{
          zIndex: (theme) => theme.zIndex.drawer + 1,
          ml: `${drawerWidth}px`,
          width: { xs: '100%', md: `calc(100% - ${drawerWidth}px)` },
        }}
      >
        <Toolbar>
          {isMobile && (
            <IconButton color="inherit" edge="start" onClick={() => setMobileOpen(true)} sx={{ mr: 1 }}>
              <MenuIcon />
            </IconButton>
          )}
          <Typography variant="h6" noWrap sx={{ flex: 1, fontSize: { xs: 16, sm: 20 } }}>
            Manufacturing Operations System
          </Typography>
          <Typography variant="body2" sx={{ mr: 2, display: { xs: 'none', sm: 'block' } }}>
            {user?.email} {user?.role ? `(${user.role})` : ''}
          </Typography>
          <Button color="inherit" startIcon={<LogoutIcon />} onClick={onLogout} sx={{ minWidth: { xs: 40, sm: 96 } }}>
            <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
            Logout
            </Box>
          </Button>
        </Toolbar>
      </AppBar>

      <Drawer
        variant={isMobile ? 'temporary' : 'permanent'}
        open={isMobile ? mobileOpen : true}
        onClose={() => setMobileOpen(false)}
        ModalProps={{ keepMounted: true }}
        sx={{
          width: isMobile ? expandedWidth : drawerWidth,
          flexShrink: 0,
          [`& .MuiDrawer-paper`]: {
            width: isMobile ? expandedWidth : drawerWidth,
            boxSizing: 'border-box',
            transition: 'width 0.2s ease',
            overflowX: 'hidden',
          },
        }}
      >
        {drawerContent}
      </Drawer>

      <Box component="main" sx={{ flexGrow: 1, p: { xs: 1.25, sm: 2, md: 3 }, minWidth: 0, width: '100%' }}>
        <Toolbar />
        {children}
      </Box>
    </Box>
  );
}

export default Layout;
