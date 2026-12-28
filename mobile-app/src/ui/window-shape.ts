/** Six panes; one more room lights at every step the order takes. */
export const panes = [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]].map(([x, y]) => ({ x: 14 + x! * 88, y: 14 + y! * 62, w: 82, h: 56 }));
export const stepOf = { pending: 0, confirmed: 1, preparing: 2, ready: 3, out_for_delivery: 4, delivered: 5, completed: 5, return_requested: 5, delivery_failed: 3, cancelled: 0, returned: 0, refunded: 0 } as const;
export const lit = (step: number, i: number) => step >= 5 || (step > 0 && i <= step);
