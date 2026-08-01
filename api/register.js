const { pool, setupDB } = require('./db');

module.exports = async function handler(req, res) {
    try {
        await setupDB();
        
        if (req.method !== 'POST') {
            res.setHeader('Allow', ['POST']);
            return res.status(405).end(`Method ${req.method} Not Allowed`);
        }
        
        const { fullName, tableName, autoCheckIn } = req.body;
        
        if (!fullName || fullName.trim() === '') {
            return res.status(400).json({ error: 'Full name is required' });
        }
        
        // Generate a unique ID for manual entries
        const id = 'guest-manual-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
        const searchString = fullName.trim().toLowerCase();
        
        const isCheckedIn = autoCheckIn === true;
        const checkInTime = isCheckedIn ? new Date().toISOString() : null;
        
        // We'll leave firstName and lastName blank for manual entries, or we could split them.
        // It's safer to just rely on full_name and search_string.
        const nameParts = fullName.trim().split(' ');
        const firstName = nameParts[0] || '';
        const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : '';
        
        const result = await pool.query(
            `INSERT INTO guests (guest_id, first_name, last_name, full_name, search_string, table_name, is_checked_in, check_in_time) 
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             RETURNING *`,
            [
                id, 
                firstName, 
                lastName, 
                fullName.trim(), 
                searchString, 
                tableName ? tableName.trim() : 'Unassigned', 
                isCheckedIn, 
                checkInTime
            ]
        );
        
        return res.status(200).json({ success: true, guest: result.rows[0] });
        
    } catch (err) {
        console.error("Registration Error:", err);
        return res.status(500).json({ error: 'Internal Server Error' });
    }
}
