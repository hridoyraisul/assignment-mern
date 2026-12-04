import "./globals.css";

export const metadata = {
  title: "MERN Starter",
  description: "A Next.js and Express application starter."
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
