import "./globals.css";

export const metadata = {
  title: "Product Team Task Manager",
  description: "Minimal team task manager MVP",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
