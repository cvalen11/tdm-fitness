import { parse } from 'csv-parse/sync';

const csv = `name,source,barcode,baseUnit,servingSize,servingDescription,calories,protein,fat,carbs
Apple,custom,123456,ml,100,small apple,52,0.3,0.1,14`;

const records = parse(csv, {
  columns: true,
  skip_empty_lines: true,
  trim: true
});

console.log('Parsed records:');
console.log(records);