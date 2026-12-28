import { NewOrders } from "@/ui/new-orders";
import { RoleTabs } from "@/ui/tabs";
export default function Merchant() { return <><NewOrders /><RoleTabs who="merchant" tabs={[{ name: "index", label: "t_night", icon: "night" }, { name: "orders", label: "t_work", icon: "orders" }, { name: "shelf", label: "t_shelf", icon: "shelf" }]} /></>; }
