import { logoutAction } from "./logout-action";

export default function LogoutButton() {
  return (
    <form action={logoutAction}>
      <button className="btn btn-ghost" style={{ minHeight: 38, padding: "0 14px" }}>
        Sign out
      </button>
    </form>
  );
}
