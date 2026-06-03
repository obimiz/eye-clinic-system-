import "./globals.css";
import Providers from "@/components/shared/Providers";

export const metadata = {
  title: "EyeClinic System",
  description: "Eye Clinic Management System",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased" suppressHydrationWarning>
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}
