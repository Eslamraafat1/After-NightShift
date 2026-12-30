const styles: Record<string, { board: string; text: string; shadow: string }> = {
  enamel: { board: "bg-[#0b6258] border-[#ffdf8e]", text: "#ffdf8e", shadow: "3px 3px 0 #04110f" }, neon: { board: "bg-[#2a0f12] border-[#ff6a4d]", text: "#fff0c4", shadow: "0 0 6px #ffb45e, 0 0 18px #ff6a4d" },
  paper: { board: "bg-[#f3ead2] border-[#c42d14]", text: "#c42d14", shadow: "none" }, brass: { board: "bg-[#5a3318] border-[#d6963f]", text: "#f0c274", shadow: "0 2px 0 #2c1508" },
};
/** A seller's own shop sign, in the hand-lettering face. */
export function StoreSign({ name, style, small, as: Tag = "p", paint }: { name: string; style: string; small?: boolean; as?: "p" | "h1"; paint?: boolean }) {
  const s = styles[style] ?? styles.enamel!;
  return <Tag dir="auto" className={`${s.board} ${small ? "border-2 px-1 py-2 text-xl" : `border-4 px-4 py-5 ${Tag === "h1" ? "text-4xl md:text-7xl" : "text-4xl"}`} text-center font-sign leading-[1.6] font-normal break-words`} style={{ color: s.text, textShadow: s.shadow }}><span className={paint ? "sign-paint inline-block" : undefined}>{name}</span></Tag>;
}
