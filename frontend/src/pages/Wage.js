import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Grid,
  Paper,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { Image as ImageIcon, Refresh as RefreshIcon, Save as SaveIcon } from '@mui/icons-material';
import api from '../services/api';
import { exportElementAsImage } from '../utils/exportImage';

const today = () => new Date().toISOString().slice(0, 10);
const roundTotalToTen = (value) => Math.ceil(value / 10) * 10;

const createFactoryForm = () => ({
  av: 0,
  d: 0,
  s: 0,
  c: 0,
  p: 0,
  m: 0,
  a1: 0,
  a2: 0,
  u: 0,
  st: 0,
  tarp: 0,
});

const createFactoryAmounts = () => ({
  av: 0,
  d: 0,
  s: 0,
  c: 0,
  p: 0,
  m: 0,
  a1: 0,
  a2: 0,
  u: 0,
  st: 0,
  tarp: 0,
});

const rates = {
  av: 8.25,
  s: 5,
  c: 5,
  p: 6.5,
  m: 7,
  a1: 3,
  a2: 3,
  u: 80,
  st: 0.6,
};

const metricRows = [
  ['av', 'SUM AV', 'Bags Produced', rates.av],
  ['d', 'SUM D', 'Bags Delivered', 'By bag weight'],
  ['s', 'SUM S', 'Salt mixed', rates.s],
  ['c', 'SUM C', 'Colour mixed', rates.c],
  ['p', 'SUM P', 'Husk grinded', rates.p],
  ['m', 'SUM M', 'Maize grinded', rates.m],
  ['a1', 'SUM A1', 'Bags Loaded', rates.a1],
  ['a2', 'SUM A2', 'Bags Unloaded', rates.a2],
  ['u', 'SUM U', 'Ton unloaded', rates.u],
  ['st', 'SUM ST', 'Bags stacked', rates.st],
  ['tarp', 'SUM T', 'Tarpaulin charges', 'Direct amount'],
];

function deliveredCost(summary) {
  return summary.reduce((sum, row) => {
    const delivered = Number(row.delivered || 0);
    const weight = Number(row.weight_per_bag_kg || 50);
    let rate = 4;
    if (weight < 49 && weight > 39) rate = 3;
    if (weight < 30 && weight > 20) rate = 3;
    if (weight <= 20) rate = 1.5;
    return sum + delivered * rate;
  }, 0);
}

function Wage() {
  const [tab, setTab] = useState(0);
  const [date, setDate] = useState(today());
  const [forms, setForms] = useState({ R: createFactoryForm(), S: createFactoryForm() });
  const [amounts, setAmounts] = useState({ R: createFactoryAmounts(), S: createFactoryAmounts() });
  const [summaries, setSummaries] = useState({ R: [], S: [] });
  const [finals, setFinals] = useState({ tea: 200 });
  const factory = tab === 0 ? 'R' : 'S';

  const calculateFieldAmount = (key, field, value, summaryRows = summaries[key]) => {
    if (field === 'd') return deliveredCost(summaryRows || []);
    if (field === 'tarp') return Number(value || 0);
    return Number(value || 0) * Number(rates[field] || 0);
  };

  const loadProduction = async (preserveSavedAmounts = false) => {
    const [rRes, sRes] = await Promise.all([
      api.getProductionSummary('R', date),
      api.getProductionSummary('S', date),
    ]);
    const nextSummaries = { R: rRes.data || [], S: sRes.data || [] };
    setSummaries(nextSummaries);
    if (preserveSavedAmounts) return;
    setForms((prev) => ({
      R: {
        ...prev.R,
        av: nextSummaries.R.reduce((sum, row) => sum + Number(row.produced || 0), 0),
        d: nextSummaries.R.reduce((sum, row) => sum + Number(row.delivered || 0), 0),
      },
      S: {
        ...prev.S,
        av: nextSummaries.S.reduce((sum, row) => sum + Number(row.produced || 0), 0),
        d: nextSummaries.S.reduce((sum, row) => sum + Number(row.delivered || 0), 0),
      },
    }));
    setAmounts((prev) => {
      const nextR = {
        ...forms.R,
        av: nextSummaries.R.reduce((sum, row) => sum + Number(row.produced || 0), 0),
        d: nextSummaries.R.reduce((sum, row) => sum + Number(row.delivered || 0), 0),
      };
      const nextS = {
        ...forms.S,
        av: nextSummaries.S.reduce((sum, row) => sum + Number(row.produced || 0), 0),
        d: nextSummaries.S.reduce((sum, row) => sum + Number(row.delivered || 0), 0),
      };
      return {
        R: { ...prev.R, av: calculateFieldAmount('R', 'av', nextR.av, nextSummaries.R), d: calculateFieldAmount('R', 'd', nextR.d, nextSummaries.R) },
        S: { ...prev.S, av: calculateFieldAmount('S', 'av', nextS.av, nextSummaries.S), d: calculateFieldAmount('S', 'd', nextS.d, nextSummaries.S) },
      };
    });
  };

  useEffect(() => {
    const loadSavedWage = async () => {
      const response = await api.getWage(date);
      if (response.data) {
        setForms(response.data.forms || { R: createFactoryForm(), S: createFactoryForm() });
        setAmounts(response.data.amounts || { R: createFactoryAmounts(), S: createFactoryAmounts() });
        setFinals((prev) => ({ ...prev, ...(response.data.finals || {}) }));
      } else {
        setForms({ R: createFactoryForm(), S: createFactoryForm() });
        setAmounts({ R: createFactoryAmounts(), S: createFactoryAmounts() });
        setFinals({ tea: 200 });
      }
      await loadProduction(Boolean(response.data));
    };

    loadSavedWage().catch(() => {
      loadProduction().catch(() => {});
    });
  }, [date]);

  const factoryAmount = (key) => {
    const factoryAmounts = amounts[key] || createFactoryAmounts();
    return Object.values(factoryAmounts).reduce((sum, value) => sum + (Number(value) || 0), 0);
  };

  const computed = useMemo(() => {
    const factoryTotal = factoryAmount('R') + factoryAmount('S');
    const tea = Number(finals.tea) || 0;
    return { factoryTotal, tea, total: roundTotalToTen(factoryTotal + tea) };
  }, [amounts, finals]);

  const updateForm = (key, field, value) => {
    setForms((prev) => ({ ...prev, [key]: { ...prev[key], [field]: value } }));
    setAmounts((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        [field]: calculateFieldAmount(key, field, value),
      },
    }));
  };

  const updateAmount = (key, field, value) => {
    setAmounts((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        [field]: value,
      },
    }));
  };

  const save = () => {
    api.saveWage(date, { forms, amounts, finals: { tea: computed.tea } });
  };

  const exportCurrent = () => exportElementAsImage(`wage-${factory}`, `wage-${factory}-${date}.png`);

  return (
    <Box>
      <Typography variant="h4" gutterBottom>Wage Calculation</Typography>
      <Paper sx={{ mb: 2 }}>
        <Tabs value={tab} onChange={(_, value) => setTab(value)}>
          <Tab label="R" />
          <Tab label="S" />
        </Tabs>
      </Paper>

      <Box display="flex" gap={1} mb={2}>
        <TextField type="date" size="small" value={date} onChange={(e) => setDate(e.target.value)} />
        <Button startIcon={<RefreshIcon />} variant="outlined" onClick={() => loadProduction()}>Refresh Production</Button>
        <Button startIcon={<SaveIcon />} variant="outlined" onClick={save}>Save</Button>
        <Button startIcon={<ImageIcon />} variant="outlined" onClick={exportCurrent}>Export {factory}</Button>
      </Box>

      <Grid container spacing={2}>
        <Grid item xs={12} lg={8}>
          <Card id={`wage-${factory}`}>
            <CardContent>
              <Typography variant="h6" gutterBottom>{factory} Factory Wage</Typography>
              <TableContainer component={Paper} variant="outlined">
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Code</TableCell>
                      <TableCell>Item</TableCell>
                      <TableCell align="right">Qty</TableCell>
                      <TableCell align="right">Calculation</TableCell>
                      <TableCell align="right">Amount</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {metricRows.map(([field, code, label, rate]) => {
                      const qty = Number(forms[factory][field] || 0);
                      const formula = field === 'd'
                        ? `Delivered by product weight = ${deliveredCost(summaries[factory]).toFixed(2)}`
                        : field === 'tarp'
                          ? 'Direct amount'
                          : `${qty} * ${rate} = ${(qty * Number(rate || 0)).toFixed(2)}`;
                      return (
                        <TableRow key={field}>
                          <TableCell>{code}</TableCell>
                          <TableCell>{label}</TableCell>
                          <TableCell align="right">
                            <TextField
                              size="small"
                              type="number"
                              value={forms[factory][field]}
                              onChange={(e) => updateForm(factory, field, e.target.value)}
                              sx={{ width: 100 }}
                            />
                          </TableCell>
                          <TableCell align="right">{formula}</TableCell>
                          <TableCell align="right">
                            <TextField
                              size="small"
                              type="number"
                              value={amounts[factory][field]}
                              onChange={(e) => updateAmount(factory, field, e.target.value)}
                              sx={{ width: 120 }}
                            />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
              <Alert severity="info" sx={{ mt: 2 }}>
                {factory} Amount: Rs {factoryAmount(factory)}
              </Alert>
              {factory === 'R' && (
                <Box sx={{ mt: 2 }}>
                  <Typography variant="h6">Final Calculation</Typography>
                  <TextField sx={{ mt: 1 }} size="small" type="number" label="Tea amount" value={finals.tea} inputProps={{ step: 'any', min: 0 }} onChange={(e) => setFinals({ tea: e.target.value })} />
                  <Grid container spacing={1} sx={{ mt: 2 }}>
                    <Grid item xs={12} md={4}><Typography>Factory R &amp; S: Rs {computed.factoryTotal.toFixed(2)}</Typography></Grid>
                    <Grid item xs={12} md={4}><Typography>Tea: Rs {computed.tea.toFixed(2)}</Typography></Grid>
                    <Grid item xs={12} md={4}><Typography fontWeight={700}>Total Amount: Rs {computed.total}</Typography></Grid>
                  </Grid>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} lg={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>Production Used</Typography>
              <TableContainer sx={{ width: '100%' }}>
              <Table size="small" sx={{ '& th, & td': { px: 1, py: 0.75 }, '& th': { fontWeight: 700, bgcolor: 'action.hover' } }}>
                <TableHead>
                  <TableRow>
                    <TableCell>Product</TableCell>
                    <TableCell align="right">Produced</TableCell>
                    <TableCell align="right">Delivered</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {summaries[factory].length === 0 && (
                    <TableRow><TableCell colSpan={3} align="center">No production recorded for this date</TableCell></TableRow>
                  )}
                  {summaries[factory].map((row) => (
                    <TableRow key={row.product_id}>
                      <TableCell>{row.product_name}</TableCell>
                      <TableCell align="right">{row.produced}</TableCell>
                      <TableCell align="right">{row.delivered}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}

export default Wage;
