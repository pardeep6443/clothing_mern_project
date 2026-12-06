import { AlignJustify, LogOut, Store } from "lucide-react";
import { Button } from "../ui/button";
import { ThemeToggle } from "../theme-toggle";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { logoutUser } from "@/store/auth-slice";

function AdminHeader({ setOpen }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  function handleLogout() {
    dispatch(logoutUser());
  }

  return (
    <header className="flex items-center justify-between px-4 sm:px-6 py-3 bg-white dark:bg-[#121214] border-b border-neutral-200 dark:border-[#27272A] text-neutral-950 dark:text-neutral-100">
      <Button
        onClick={() => setOpen(true)}
        variant="outline"
        size="icon"
        className="lg:hidden bg-white dark:bg-[#18181B] text-neutral-900 dark:text-neutral-100 border-neutral-300 dark:border-[#3F3F46] hover:bg-neutral-100 dark:hover:bg-[#27272A] cursor-pointer"
      >
        <AlignJustify className="w-5 h-5" />
        <span className="sr-only">Toggle Menu</span>
      </Button>

      <div className="flex flex-1 items-center justify-end gap-2.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => navigate("/shop/home")}
          className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium bg-white dark:bg-[#18181B] text-neutral-900 dark:text-neutral-100 border-neutral-300 dark:border-[#3F3F46] hover:bg-neutral-100 dark:hover:bg-[#27272A] cursor-pointer"
        >
          <Store className="w-4 h-4" />
          <span className="hidden sm:inline">Storefront</span>
        </Button>

        <ThemeToggle className="text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-[#3F3F46] bg-white dark:bg-[#18181B] hover:bg-neutral-100 dark:hover:bg-[#27272A] rounded-md" />

        <Button
          onClick={handleLogout}
          className="inline-flex gap-2 items-center rounded-md px-4 py-2 text-sm font-medium bg-neutral-950 dark:bg-neutral-100 text-white dark:text-neutral-950 hover:bg-neutral-800 dark:hover:bg-white shadow-sm cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Logout
        </Button>
      </div>
    </header>
  );
}

export default AdminHeader;