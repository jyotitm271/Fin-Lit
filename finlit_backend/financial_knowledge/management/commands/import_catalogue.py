from django.core.management.base import BaseCommand, CommandError

from financial_knowledge import loader


class Command(BaseCommand):
    help = "Import the financial knowledge catalogue (safe to repeat; never drops data)."

    def handle(self, *args, **options):
        try:
            imported = loader.load()
        except loader.CatalogueError as error:
            raise CommandError(str(error))
        self.stdout.write("Catalogue imported." if imported else "Catalogue already present; nothing changed.")
        self.stdout.write(f"Records: {loader.counts()}")
        problems = loader.verify()
        if problems:
            raise CommandError("Verification failed: " + "; ".join(problems))
        self.stdout.write(self.style.SUCCESS("Verified: counts, unique knowledge ids and relationships."))
