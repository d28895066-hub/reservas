import Link from "next/link";
import { loginDemo } from "@/app/auth/actions";

const features = [
  "Tus clientes reservan solos desde un enlace, a cualquier hora.",
  "Define tus servicios y horarios; nunca se cruzan dos citas.",
  "Ve y gestiona todas tus citas desde un panel sencillo.",
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-8 bg-white px-6 py-16 text-zinc-900">
      <div className="space-y-3">
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Reservas</h1>
        <p className="text-lg text-zinc-600">
          Citas en línea para tu negocio. Comparte un enlace y deja que tus clientes reserven sin llamadas ni mensajes.
        </p>
      </div>
      <ul className="space-y-2 text-zinc-700">
        {features.map((f) => (
          <li key={f} className="flex gap-2">
            <span aria-hidden className="text-emerald-600">✓</span>
            {f}
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-3 sm:flex-row">
        <form action={loginDemo} className="sm:flex-1">
          <button className="w-full rounded-lg bg-emerald-600 px-4 py-3 font-medium text-white hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600">
            Probar demo
          </button>
        </form>
        <Link
          href="/signup"
          className="rounded-lg border border-zinc-300 px-4 py-3 text-center font-medium hover:bg-zinc-50 sm:flex-1"
        >
          Crear cuenta
        </Link>
      </div>
      <div className="flex flex-col gap-2 text-sm">
        <Link href="/login" className="text-emerald-700 underline">Iniciar sesión</Link>
        <Link href="/b/barberia-demo" className="text-emerald-700 underline">
          Ver la página de reservas de la demo
        </Link>
      </div>
    </main>
  );
}
