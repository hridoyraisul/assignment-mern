import "./globals.css";

export const metadata = {
  title: "Secure Notes",
  description: "A private note-taking app with public posts and role-based administration."
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
