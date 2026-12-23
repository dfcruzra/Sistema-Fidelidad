"""Avanza el reloj de evaluación en una base de demostración."""

import argparse
from core import APPLE, GOOGLE, reminders, now, init

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("days", type=int, choices=range(1, 366), metavar="DIAS")
    args = parser.parse_args()
    if (APPLE, GOOGLE) != ("mock", "mock"):
        raise SystemExit("Simulación bloqueada con un emisor real.")
    init()
    print("Recordatorios creados en esta base:", reminders(now() + args.days * 86400))
