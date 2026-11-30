function translate(sql, params = []) {
  let position = 0;
  let result = sql.replace(/\?/g, () => `$${++position}`);
  if (position !== params.length) throw new Error(`SQL parameter count mismatch: ${position} placeholders, ${params.length} values`);

  result = result
    .replace(/json_each\(o\.order_items\)/gi, 'jsonb_array_elements(o.order_items::jsonb) AS json_each(value)')
    .replace(/json_extract\(value,\s*'\$\.(product_id|quantity)'\)/gi, (_, key) => `(value->>'${key}')::integer`)
    .replace(/date\('now',\s*'\+5 hours',\s*'\+30 minutes'\)/gi, "(CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date")
    .replace(/date\((\w+\.\w+),\s*'\+5 hours',\s*'\+30 minutes'\)/gi, "($1 + INTERVAL '5 hours 30 minutes')::date")
    .replace(/date\(([^()]+)\)/gi, '($1)::date')
    .replace(/(::date\s*=\s*)(\$\d+)(?!::date)/gi, '$1$2::date')
    .replace(/\bLIKE\b/gi, 'ILIKE');

  return { sql: result, params };
}

module.exports = { translate };
