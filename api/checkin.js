const { pool, setupDB } = require('./db');

module.exports = async function handler(req, res) {
    try {
        await setupDB();
        
        if (req.method === 'POST') {
            const { id } = req.body;
            if (!id) return res.status(400).json({ error: 'Missing guest id' });
            
            // Check if already checked in
            const check = await pool.query('SELECT is_checked_in, full_name FROM guests WHERE guest_id = $1', [id]);
            if (check.rows.length === 0) {
                return res.status(404).json({ error: 'Guest not found' });
            }
            
            if (check.rows[0].is_checked_in) {
                return res.status(400).json({ error: `${check.rows[0].full_name} is already checked in.` });
            }
            
            // Mark as checked in
            const time = new Date().toISOString();
            await pool.query(
                'UPDATE guests SET is_checked_in = true, check_in_time = $1 WHERE guest_id = $2',
                [time, id]
            );
            
            return res.status(200).json({ success: true, checkInTime: time });
        }
        
        res.setHeader('Allow', ['POST']);
        return res.status(405).end(`Method ${req.method} Not Allowed`);
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: 'Internal Server Error' });
    }
}
