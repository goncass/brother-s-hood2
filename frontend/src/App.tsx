import { Outlet, Route, Routes } from "react-router-dom";
import Home from "@/pages/Home";
import Admin from "@/pages/Admin";
import ClerkAuthProvider from "@/components/auth/ClerkAuthProvider";

// Clerk only wraps the reserved area, so the public homepage never waits on auth config.
function AuthArea() {
  return (
    <ClerkAuthProvider>
      <Outlet />
    </ClerkAuthProvider>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route element={<AuthArea />}>
        <Route path="/admin" element={<Admin />} />
      </Route>
      <Route path="*" element={<Home />} />
    </Routes>
  );
}
