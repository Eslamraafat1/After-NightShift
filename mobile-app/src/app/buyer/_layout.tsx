import { bag } from "@/lib/cart";
import { RoleTabs } from "@/ui/tabs";
export default function Buyer() { const n = bag.useValue().reduce((a, x) => a + x.qty, 0); return <RoleTabs who="buyer" badge={{ bag: n }} tabs={[{ name: "index", label: "t_tonight", icon: "night" }, { name: "market", label: "t_market", icon: "market" }, { name: "bag", label: "t_bag", icon: "bag" }, { name: "orders", label: "t_orders", icon: "orders" }]} />; }
