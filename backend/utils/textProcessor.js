const db = require('../config/database');

class TextProcessor {
  static normalizeValue(value) {
    return String(value || '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  }

  static extractOrderDetails(text) {
    const lines = String(text || '')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    let customer = '';
    let location = '';
    const products = [];
    const quantities = [];

    lines.forEach((line, index) => {
      if (/^(location|shop|branch)\s*[:\-]/i.test(line)) {
        location = line.replace(/^(location|shop|branch)\s*[:\-]\s*/i, '').trim();
        return;
      }
      if (!customer && /^(customer|party)[:\s-]*/i.test(line)) {
        customer = line.replace(/^(customer|party)[:\s-]*/i, '').trim();
        return;
      }

      if (/^products?\s*:/i.test(line)) {
        products.push(...line.replace(/^products?\s*:\s*/i, '').split(',').map((value) => value.trim()).filter(Boolean));
        return;
      }

      if (/^quantit(?:y|ies)\s*:/i.test(line)) {
        quantities.push(...line.replace(/^quantit(?:y|ies)\s*:\s*/i, '').split(',').map((value) => Number.parseInt(value, 10)).filter((value) => value > 0));
        return;
      }

      const pairMatch = line.match(/^(.+?)[:\-\s]+(\d+)$/);
      if (pairMatch) {
        products.push(pairMatch[1].trim());
        quantities.push(Number(pairMatch[2]));
        return;
      }

      if (!customer && index === 0 && !/\d/.test(line)) {
        customer = line;
        return;
      }

      if (/^\d+$/.test(line)) {
        quantities.push(Number(line));
        return;
      }

      if (!/\d/.test(line)) {
        products.push(line);
      }
    });

    if (products.length > quantities.length && quantities.length > 0) {
      while (products.length > quantities.length) {
        quantities.push(quantities[quantities.length - 1]);
      }
    }

    if (products.length > 0 && quantities.length === 0) {
      for (let i = 0; i < products.length; i += 1) quantities.push(1);
    }

    return {
      customer,
      location,
      products,
      quantities,
      originalText: text,
    };
  }

  static getAllProducts(callback) {
    db.all('SELECT * FROM products', [], callback);
  }

  static findMatchingParty(customerName, callback) {
    const searchTerm = this.normalizeValue(customerName);
    if (!searchTerm) return callback(null, null);

    db.all('SELECT * FROM parties', [], (err, parties) => {
      if (err) return callback(err);

      let bestMatch = null;
      let bestScore = 0;

      parties.forEach((party) => {
        const candidates = [
          party.name,
          party.area,
          ...(party.keywords || '').split(','),
        ].map((value) => this.normalizeValue(value)).filter(Boolean);

        let score = 0;
        candidates.forEach((candidate) => {
          if (candidate === searchTerm) score = Math.max(score, 100);
          else if (candidate.includes(searchTerm) || searchTerm.includes(candidate)) score = Math.max(score, 80);
        });

        if (score > bestScore) {
          bestScore = score;
          bestMatch = party;
        }
      });

      return callback(null, bestScore >= 60 ? bestMatch : null);
    });
  }

  static findMatchingProduct(productName, allProducts) {
    const cleaned = this.normalizeValue(productName)
      .replace(/\b(bags?|bag|kg|kgs|kilograms?)\b/g, '')
      .trim();

    if (!cleaned || !Array.isArray(allProducts) || allProducts.length === 0) {
      return null;
    }

    let bestMatch = null;
    let bestScore = 0;

    allProducts.forEach((product) => {
      const candidates = [
        product.name,
        product.name_tamil,
        product.name_english,
        ...(product.keywords || '').split(','),
      ].map((value) => this.normalizeValue(value)).filter(Boolean);

      let score = 0;
      candidates.forEach((candidate) => {
        if (candidate === cleaned) score = Math.max(score, 100);
        else if (candidate.includes(cleaned) || cleaned.includes(candidate)) score = Math.max(score, 85);
        else {
          const searchWords = cleaned.split(/\s+/);
          const candidateWords = candidate.split(/\s+/);
          searchWords.forEach((searchWord) => {
            candidateWords.forEach((candidateWord) => {
              if (searchWord.length > 1 && candidateWord.length > 1) {
                if (searchWord === candidateWord) score = Math.max(score, 72);
                else if (searchWord.includes(candidateWord) || candidateWord.includes(searchWord)) score = Math.max(score, 64);
              }
            });
          });
        }
      });

      if (score > bestScore) {
        bestScore = score;
        bestMatch = product;
      }
    });

    return bestScore >= 60 ? bestMatch : null;
  }

  static processOrderMessage(message, callback) {
    const extracted = this.extractOrderDetails(message);

    if (!extracted.customer) {
      return callback(null, { error: 'No customer name found in message.' });
    }
    if (extracted.products.length === 0) {
      return callback(null, { error: 'No product name found in message.' });
    }
    if (extracted.quantities.length === 0) {
      return callback(null, { error: 'No valid quantity found in message.' });
    }

    return this.getAllProducts((productErr, allProducts) => {
      if (productErr) return callback(productErr);
      if (!allProducts || allProducts.length === 0) {
        return callback(null, { error: 'No products found in database. Please add products first.' });
      }

      return this.findMatchingParty(extracted.customer, (partyErr, party) => {
        if (partyErr) return callback(partyErr);
        if (!party) {
          return callback(null, {
            error: `No matching party found for "${extracted.customer}".`,
          });
        }

        const orderItems = [];
        const notFoundProducts = [];
        const summaryProducts = [];

        extracted.products.forEach((name, index) => {
          const product = this.findMatchingProduct(name, allProducts);
          if (!product) {
            notFoundProducts.push(name);
            return;
          }

          const quantity = extracted.quantities[index] || extracted.quantities[0] || 1;
          orderItems.push({ product_id: product.id, quantity });
          summaryProducts.push({ name: product.name, quantity });
        });

        if (notFoundProducts.length > 0) {
          return callback(null, {
            error: `No matching products found for: ${notFoundProducts.join(', ')}`,
          });
        }

        return callback(null, {
          orderData: {
            party_id: party.id,
            location: extracted.location || null,
            order_items: orderItems,
          },
          extracted,
          party,
          summary: {
            customerName: party.name,
            location: extracted.location,
            products: summaryProducts,
            totalQuantity: summaryProducts.reduce((sum, item) => sum + item.quantity, 0),
          },
        });
      });
    });
  }
}

module.exports = TextProcessor;
