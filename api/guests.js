const { pool, setupDB } = require('./db');

export default async function handler(req, res) {
    try {
        await setupDB();
        
        if (req.method === 'GET') {
            const { rows } = await pool.query('SELECT * FROM guests ORDER BY id ASC');
            // Format to match frontend structure
            const formatted = rows.map(r => ({
                id: r.guest_id,
                firstName: r.first_name,
                lastName: r.last_name,
                fullName: r.full_name,
                searchString: r.search_string,
                isCheckedIn: r.is_checked_in,
                checkInTime: r.check_in_time
            }));
            return res.status(200).json(formatted);
        }
        
        if (req.method === 'POST') {
            // Upload guest list
            const guests = req.body;
            
            // Clear existing data (reset)
            await pool.query('DELETE FROM guests');
            
            if (guests && guests.length > 0) {
                // Insert new data securely
                for (let g of guests) {
                    await pool.query(
                        `INSERT INTO guests (guest_id, first_name, last_name, full_name, search_string, is_checked_in, check_in_time) 
                         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
                        [g.id, g.firstName, g.lastName, g.fullName, g.searchString, g.isCheckedIn, g.checkInTime || null]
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
