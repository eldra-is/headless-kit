/** What a place says of how many it has. */
export const stockWord = (quantity: number): MessageKey =>
  quantity === 0 ? 'product.soldOut' : quantity === 1 ? 'stock.last' : 'stock.in';
