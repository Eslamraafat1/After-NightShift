/** The objects drawn by scripts/turning-objects.ts, each with its colour. */
export const turns = { box: "#d8361c", phone: "#d8361c", coins: "#d8361c", keys: "#d8361c", kanaka: "#d8361c", lamp: "#d8361c", basket: "#d8361c", scooter: "#ff6a4d", dominoes: "#d8361c", laptop: "#d8361c", coffeeBag: "#b8301a", top: "#d8361c", tote: "#d8361c", koshary: "#d8361c", hoodie: "#0c6f64", dumbbells: "#d8361c", clinicChair: "#0c6f64", sewing: "#d8361c", cards: "#d8361c" } as const;
export type TurnName = keyof typeof turns;
