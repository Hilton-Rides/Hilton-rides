export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main
      id="main-content"
      className="min-h-screen flex items-center justify-center bg-surface px-4 py-12 text-text-primary"
    >
      <div className="w-full max-w-md">{children}</div>
    </main>
  );
}
