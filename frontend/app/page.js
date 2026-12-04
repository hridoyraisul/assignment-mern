const stack = [
  "Next.js + React",
  "Tailwind CSS",
  "Express.js API",
  "MongoDB + Mongoose",
  "JWT authentication",
  "bcrypt password hashing"
];

export default function Home() {
  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-16">
      <section className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm sm:p-12">
        <p className="text-sm font-semibold uppercase tracking-widest text-indigo-600">
          Project starter
        </p>
        <h1 className="mt-4 text-4xl font-bold tracking-tight text-slate-900">
          Your app starts here.
        </h1>
        <p className="mt-4 text-lg leading-8 text-slate-600">
          The frontend, API, database, authentication foundation, and Docker
          setup are ready for your next instructions.
        </p>
        <ul className="mt-8 grid gap-3 sm:grid-cols-2">
          {stack.map((item) => (
            <li
              key={item}
              className="rounded-lg bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700"
            >
              {item}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
