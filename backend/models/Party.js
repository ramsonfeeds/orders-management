const db = require('../config/database');

class Party {
  static getAll(callback) {
    const sql = `SELECT * FROM parties ORDER BY name`;
    db.all(sql, [], (err, rows) => {
      if (err) {
        console.error('Error fetching parties:', err);
        return callback(err, null);
      }
      callback(null, rows);
    });
  }

  static getById(id, callback) {
    const sql = `SELECT * FROM parties WHERE id = ?`;
    db.get(sql, [id], (err, row) => {
      if (err) {
        console.error('Error fetching party:', err);
        return callback(err, null);
      }
      callback(null, row);
    });
  }

  static findByName(name, callback) {
    const sql = `SELECT * FROM parties WHERE name LIKE ? OR keywords LIKE ?`;
    const searchTerm = `%${name}%`;
    db.get(sql, [searchTerm, searchTerm], (err, row) => {
      if (err) {
        console.error('Error finding party:', err);
        return callback(err, null);
      }
      callback(null, row);
    });
  }

  static search(searchTerm, callback) {
    const sql = `SELECT * FROM parties WHERE name LIKE ? OR keywords LIKE ? OR area LIKE ?`;
    const term = `%${searchTerm}%`;
    db.all(sql, [term, term, term], (err, rows) => {
      if (err) {
        console.error('Error searching parties:', err);
        return callback(err, null);
      }
      callback(null, rows);
    });
  }

  static create(partyData, callback) {
    const { name, keywords, area } = partyData;
    const sql = `
      INSERT INTO parties (name, keywords, area) 
      VALUES (?, ?, ?)
    `;
    
    db.run(sql, [name, keywords || name, area || ''], function(err) {
      if (err) {
        console.error('Error creating party:', err);
        return callback(err, null);
      }
      callback(null, this.lastID);
    });
  }

  static update(id, partyData, callback) {
    const { name, keywords, area } = partyData;
    const sql = `
      UPDATE parties 
      SET name = ?, keywords = ?, area = ?
      WHERE id = ?
    `;
    
    db.run(sql, [name, keywords || name, area || '', id], function(err) {
      if (err) {
        console.error('Error updating party:', err);
        return callback(err);
      }
      callback(null, this.changes);
    });
  }

  static delete(id, callback) {
    const sql = `DELETE FROM parties WHERE id = ?`;
    db.run(sql, [id], function(err) {
      if (err) {
        console.error('Error deleting party:', err);
        return callback(err);
      }
      callback(null, this.changes);
    });
  }

  static count(callback) {
    const sql = `SELECT COUNT(*) as count FROM parties`;
    db.get(sql, [], (err, row) => {
      if (err) {
        console.error('Error counting parties:', err);
        return callback(err, null);
      }
      callback(null, row.count);
    });
  }

  // Find party by fuzzy matching on name or keywords
  static findFuzzyMatch(searchName, callback) {
    const allSql = `SELECT * FROM parties`;
    db.all(allSql, [], (err, allParties) => {
      if (err) {
        console.error('Error fetching all parties:', err);
        return callback(err, null);
      }
      
      const cleanName = searchName.toLowerCase().trim();
      const matchingParty = allParties.find(party => {
        const partyName = party.name ? party.name.toLowerCase() : '';
        const partyKeywords = party.keywords ? party.keywords.toLowerCase() : '';
        
        // Check if search term contains party name or vice versa
        if (cleanName.includes(partyName) || partyName.includes(cleanName)) {
          return true;
        }
        
        // Check keywords
        if (partyKeywords) {
          const keywordsArray = partyKeywords.split(',').map(k => k.trim());
          return keywordsArray.some(keyword => 
            cleanName.includes(keyword) || keyword.includes(cleanName)
          );
        }
        
        return false;
      });
      
      callback(null, matchingParty || null);
    });
  }
}

module.exports = Party;