const { pool, setupDB } = require('./db');

module.exports = async function handler(req, res) {
    try {
        await setupDB();
        
        if (req.method !== 'POST') {
            res.setHeader('Allow', ['POST']);
            return res.status(405).end(`Method ${req.method} Not Allowed`);
        }
        
        const { id } = req.body;
        if (!id) {
            return res.status(400).json({ error: 'Guest ID is required' });
        }
        
        // Undo the checkin
        const result = await pool.query(
            `UPDATE guests 
             SET is_checked_in = FALSE, check_in_time = NULL 
             WHERE guest_id = $1 AND is_checked_in = TRUE 
             RETURNING *`,
            [id]
        );
        
        if (result.rows.length === 0) {
            return res.status(400).json({ error: 'Guest was not checked in or does not exist.' });
        }
        
        return res.status(200).json({ success: true });
        
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: 'Internal Server Error' });
    }
}
