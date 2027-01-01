import { ref } from 'vue';

/** What the cart drawer says first when it opens, until it is closed. */
const news = ref('');
export const useCartNews = () => news;
