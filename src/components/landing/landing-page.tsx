"use client";

import Image from "next/image";
import Link from "next/link";
import { BrandMark } from "@/components/ui/brand-mark";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border/70 bg-card/95 backdrop-blur-xl shadow-sm">
        <div className="page-container flex flex-wrap items-center justify-between gap-3 py-5">
          <BrandMark className="gap-4" />
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
            >
              Login
            </Link>
            <Link href="#about" className="text-sm font-medium text-foreground transition hover:text-primary">
              About Us
            </Link>
          </div>
        </div>
      </header>

      <main className="page-container flex min-h-[calc(100vh-96px)] flex-col items-center justify-center gap-12 py-20 text-center">
        <div className="mx-auto max-w-4xl space-y-6">
          <p className="text-sm uppercase tracking-[0.35em] text-muted-foreground">Modern workforce experience</p>
          <h1 className="text-[4rem] font-semibold leading-none tracking-tight text-transparent bg-gradient-to-r from-green-400 via-cyan-300 to-sky-400 bg-clip-text sm:text-[5rem]">
            Skylark
          </h1>
          <p className="mx-auto max-w-2xl text-lg leading-8 text-muted-foreground">
            A premium HR brand experience built for clarity, speed, and polished employee engagement.
          </p>
        </div>

        <div className="w-full overflow-hidden rounded-[2rem] border border-border bg-card p-5 shadow-[0_20px_80px_rgba(5,20,60,0.25)]">
          <div className="flex gap-4 overflow-x-auto pb-2">
            {[1, 2, 3, 4].map((index) => (
              <div
                key={index}
                className="min-w-[280px] flex-1 transform overflow-hidden rounded-[1.8rem] border border-white/10 bg-slate-950/60 shadow-lg shadow-slate-950/20 transition duration-300 hover:-translate-y-1 hover:scale-[1.02] hover:shadow-2xl"
              >
                <div className="relative h-64 w-full">
                  <Image
                    src="/sl.jpg"
                    alt={`Company photo ${index}`}
                    fill
                    className="object-cover"
                  />
                </div>
                <div className="border-t border-white/10 bg-slate-950/70 px-5 py-4 text-left">
                  <p className="text-sm uppercase tracking-[0.35em] text-primary">Brand moment</p>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">A refined view of our modern workplace identity.</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <section id="about" className="w-full rounded-[2rem] border border-border bg-secondary/30 px-8 py-10 text-left shadow-sm shadow-slate-950/10 sm:px-12">
          <p className="text-sm uppercase tracking-[0.35em] text-primary">About Skylark</p>
          <h2 className="mt-4 text-4xl font-semibold leading-tight text-foreground sm:text-5xl">
            A unified leave platform that feels premium and effortless.
          </h2>
          <p className="mt-6 max-w-3xl text-base leading-8 text-muted-foreground">
            We build clean, branded HR tools that help teams move faster while keeping employee experience clear and polished.
          </p>
        </section>
      </main>
      <footer className="bg-gradient-to-r from-sky-700 via-cyan-600 to-emerald-600 text-white">
        <div className="page-container py-12">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            <div>
              <BrandMark className="mb-4" />
              <p className="text-sm text-sky-100 max-w-md">Skylark IT Solutions &amp; Managed Services — premium HR platforms and managed IT services for modern organisations.</p>
              <p className="mt-4 text-xs opacity-80">© {new Date().getFullYear()} Skylark IT Solutions. All rights reserved.</p>
            </div>

            <div>
              <h4 className="text-sm font-semibold">Contact</h4>
              <a href="mailto:info@skylarkmyanmar.com" className="mt-3 block text-sm text-white/90 hover:underline">info@skylarkmyanmar.com</a>
              <ul className="mt-3 space-y-1 text-sm text-white/90">
                <li>(+95) 9444977435</li>
                <li>(+95) 9251241562</li>
                <li>(+95) 9251241563</li>
                <li>01 9250185</li>
                <li>01 9250186</li>
                <li>01 9250187</li>
                <li>01 9250188</li>
                <li>01 9250189</li>
              </ul>
            </div>

            <div>
              <h4 className="text-sm font-semibold">Address</h4>
              <address className="mt-3 not-italic text-sm leading-relaxed text-white/90">
                No. 89-97, Room-F, Ground Floor<br />
                Diamond Crown Condo, Yawmingyi Ward<br />
                Boyarnyunt Street, Dagon Township<br />
                Yangon, Myanmar
              </address>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
