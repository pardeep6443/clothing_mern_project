import {
  BadgeCheck,
  BarChart3,
  ChartNoAxesCombined,
  LayoutDashboard,
  ShoppingBasket,
  TicketPercent,
} from "lucide-react";
import { Fragment } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "../ui/sheet";

const adminSidebarMenuItems = [
  {
    id: "dashboard",
    label: "Dashboard",
    path: "/admin/dashboard",
    icon: <LayoutDashboard className="w-5 h-5" />,
  },
  {
    id: "analytics",
    label: "Analytics",
    path: "/admin/analytics",
    icon: <BarChart3 className="w-5 h-5" />,
  },
  {
    id: "products",
    label: "Products",
    path: "/admin/products",
    icon: <ShoppingBasket className="w-5 h-5" />,
  },
  {
    id: "orders",
    label: "Orders",
    path: "/admin/orders",
    icon: <BadgeCheck className="w-5 h-5" />,
  },
  {
    id: "coupons",
    label: "Coupons",
    path: "/admin/coupons",
    icon: <TicketPercent className="w-5 h-5" />,
  },
];

function MenuItems({ setOpen }) {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <nav className="mt-8 flex-col flex gap-1.5">
      {adminSidebarMenuItems.map((menuItem) => {
        const isActive = location.pathname === menuItem.path;
        return (
          <button
            type="button"
            key={menuItem.id}
            onClick={() => {
              navigate(menuItem.path);
              if (setOpen) setOpen(false);
            }}
            className={`flex w-full cursor-pointer text-base font-medium items-center gap-3 rounded-md px-3.5 py-2.5 transition-colors text-left ${
              isActive
                ? "bg-neutral-950 dark:bg-neutral-100 text-white dark:text-neutral-950 font-semibold shadow-xs"
                : "text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#1F1F24] hover:text-neutral-950 dark:hover:text-white"
            }`}
          >
            {menuItem.icon}
            <span>{menuItem.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

function AdminSideBar({ open, setOpen }) {
  const navigate = useNavigate();

  return (
    <Fragment>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="left"
          className="w-64 bg-white dark:bg-[#121214] text-neutral-950 dark:text-neutral-100 border-r border-neutral-200 dark:border-[#27272A] p-4"
        >
          <div className="flex flex-col h-full">
            <SheetHeader className="border-b border-neutral-200 dark:border-[#27272A] pb-4 px-0">
              <SheetTitle className="flex gap-2.5 mt-2 items-center text-neutral-950 dark:text-neutral-50">
                <ChartNoAxesCombined size={26} />
                <span className="text-xl font-extrabold tracking-tight">
                  Admin Panel
                </span>
              </SheetTitle>
            </SheetHeader>
            <MenuItems setOpen={setOpen} />
          </div>
        </SheetContent>
      </Sheet>
      <aside className="hidden w-64 shrink-0 flex-col border-r border-neutral-200 dark:border-[#27272A] bg-white dark:bg-[#121214] text-neutral-950 dark:text-neutral-100 p-6 lg:flex">
        <button
          type="button"
          onClick={() => navigate("/admin/dashboard")}
          className="flex cursor-pointer items-center gap-2.5 text-left text-neutral-950 dark:text-neutral-50"
        >
          <ChartNoAxesCombined size={26} />
          <h1 className="text-xl font-extrabold tracking-tight">Admin Panel</h1>
        </button>
        <MenuItems />
      </aside>
    </Fragment>
  );
}

export default AdminSideBar;