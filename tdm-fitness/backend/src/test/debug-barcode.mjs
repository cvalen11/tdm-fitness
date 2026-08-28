import { fetchOpenFoodFacts } from '../lib/openfoodfacts-utils.js';

const barcode = '0050000077648';
const result = await fetchOpenFoodFacts(barcode);
console.log('Result:', JSON.stringify(result, null, 2));