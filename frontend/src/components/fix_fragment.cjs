const fs = require('fs');
const content = fs.readFileSync('PostJobModal.jsx', 'utf8');

// Add closing fragment tag after the last ');' before 'const EMPTY_QUESTION'
const newContent = content.replace(
  /(\);\s*})(\s*const EMPTY_QUESTION)/,
  '$1\n</>\$2'
);
fs.writeFileSync('PostJobModal.jsx', newContent);
console.log('Fixed!');