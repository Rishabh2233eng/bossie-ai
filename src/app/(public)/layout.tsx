import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div aria-hidden className="scroll-progress" />
      <Navbar />
      <main id="main">{children}</main>
      <Footer />
    </>
  );
}
