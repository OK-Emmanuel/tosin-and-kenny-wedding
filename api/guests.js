const { pool, setupDB } = require('./db');
const fs = require('fs');
const path = require('path');
const Papa = require('papaparse');

module.exports = async function handler(req, res) {
    try {
        await setupDB();
        
        if (req.method === 'GET') {
            // First check if DB is empty
            let { rows } = await pool.query('SELECT * FROM guests ORDER BY id ASC');
            
            // If empty, preload from local CSV
            if (rows.length === 0) {
                const csvPath = path.join(process.cwd(), 'wedding-guests.csv');
                
                if (fs.existsSync(csvPath)) {
                    let fileContent = fs.readFileSync(csvPath, 'utf8');
                    
                    // Fix for CSVs with leading empty commas or titles
                    const lines = fileContent.split(/\r?\n/);
                    let startIndex = 0;
                    for (let i = 0; i < lines.length; i++) {
                        if (lines[i].toLowerCase().includes('s/n') && lines[i].toLowerCase().includes('names')) {
                            startIndex = i;
                            break;
                        }
                    }
                    fileContent = lines.slice(startIndex).join('\n');
                    
                    const parsed = Papa.parse(fileContent, {
                        header: true,
                        skipEmptyLines: true
                    });
                    
                    if (parsed.data && parsed.data.length > 0) {
                        const values = [];
                        const valueStrings = [];
                        let paramIndex = 1;
                        
                        for (let i = 0; i < parsed.data.length; i++) {
                            const row = parsed.data[i];
                            const getVal = (keyStr) => {
                                const key = Object.keys(row).find(k => k.trim().toLowerCase() === keyStr.toLowerCase());
                                return key ? row[key] : '';
                            };
                            
                            let fullName = getVal('names') || getVal('name');
                            let tableName = getVal('table name') || getVal('table_name') || getVal('table') || '';
                            
                            if (fullName) {
                                fullName = fullName.replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
                                fullName = fullName.split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join(' ');
                                tableName = tableName.toString().trim();
                                
                                const guestId = `guest-${i + 1}`;
                                
                                valueStrings.push(`($${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++})`);
                                values.push(guestId, '', '', fullName, fullName.toLowerCase(), tableName, false, null);
                            }
                        }
                        
                        if (valueStrings.length > 0) {
                            const queryText = `INSERT INTO guests (guest_id, first_name, last_name, full_name, search_string, table_name, is_checked_in, check_in_time) VALUES ${valueStrings.join(', ')} ON CONFLICT (guest_id) DO NOTHING`;
                            await pool.query(queryText, values);
                        }
                        
                        // Refetch after preloading
                        const newRows = await pool.query('SELECT * FROM guests ORDER BY id ASC');
                        rows = newRows.rows;
                    }
                }
            }

            // Format to match frontend structure
            const formatted = rows.map(r => ({
                id: r.guest_id,
                firstName: r.first_name,
                lastName: r.last_name,
                fullName: r.full_name,
                searchString: r.search_string,
                tableName: r.table_name,
                isCheckedIn: r.is_checked_in,
                checkInTime: r.check_in_time
            }));
            return res.status(200).json(formatted);
        }
        
        // Manual override POST to upload from external tool (kept for fallback)
        if (req.method === 'POST') {
            const guests = req.body;
            await pool.query('DELETE FROM guests');
            if (guests && guests.length > 0) {
                for (let g of guests) {
                    await pool.query(
                        `INSERT INTO guests (guest_id, first_name, last_name, full_name, search_string, table_name, is_checked_in, check_in_time) 
                         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
                        [g.id, g.firstName, g.lastName, g.fullName, g.searchString, g.tableName || '', g.isCheckedIn, g.checkInTime || null]
                    );
                }
            }
            return res.status(200).json({ success: true, count: guests.length });
        }
        
        res.setHeader('Allow', ['GET', 'POST']);
        return res.status(405).end(`Method ${req.method} Not Allowed`);
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: 'Internal Server Error' });
    }
}
