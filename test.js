const Papa = require('papaparse');
const fs = require('fs');
const path = require('path');

const csvPath = path.join(__dirname, 'wedding-guests.csv');
let fileContent = fs.readFileSync(csvPath, 'utf8');

// Find the line that actually has the headers to avoid leading empty/comma rows
const lines = fileContent.split(/\r?\n/);
let startIndex = 0;
for (let i = 0; i < lines.length; i++) {
    if (lines[i].toLowerCase().includes('s/n') && lines[i].toLowerCase().includes('names')) {
        startIndex = i;
        break;
    }
}
// Rejoin the valid lines
fileContent = lines.slice(startIndex).join('\n');

const parsed = Papa.parse(fileContent, {
    header: true,
    skipEmptyLines: true
});

console.log("Parsed header:", parsed.meta.fields);
if (parsed.data.length > 0) {
    console.log("First row:", parsed.data[0]);
}
console.log("Total rows:", parsed.data.length);
