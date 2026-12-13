from django.utils import timezone

from core.utils import iso

from .base import Base, CatalogueBase


class GrievanceTests(Base):
    def test_flow_and_privacy(self):
        c, other = self.customer(), self.customer()
        order = self.order(c)
        base = {"category": "Delivery", "subject": "Late delivery", "message": "My parcel has not arrived yet."}
        self.call("post", "/api/grievances", c, {**base, "message": "short"}, 400)
        self.call("post", "/api/grievances", c, {**base, "category": "Hacking"}, 400)
        self.call("post", "/api/grievances", other, {**base, "orderId": order["orderId"]}, 400)
        g = self.call("post", "/api/grievances", c, {**base, "orderId": order["orderId"]}, 201).json()["grievance"]
        self.assertEqual((g["status"], g["orderId"]), ("Pending", order["orderId"]))
        self.assertEqual(self.call("get", "/api/grievances", other).json()["grievances"], [])
        self.call("get", f"/api/grievances/{g['id']}", other, status=404)
        url = f"/api/admin/grievances/{g['id']}"
        self.call("patch", url, c, {"status": "Resolved", "response": "x"}, 403)
        self.call("patch", url, self.admin, {"status": "Resolved"}, 400)
        self.call("patch", url, self.admin, {"status": "In Progress", "response": "Checking."}, 200)
        kept = self.call("patch", url, self.admin, {"status": "Pending"}, 200).json()["grievance"]
        self.assertEqual(kept["response"], "Checking.")
        self.assertEqual(len(self.call("get", "/api/admin/grievances?search=late&status=Pending", self.admin).json()["grievances"]), 1)


class ReportTests(Base):
    def test_dashboard_customers_and_reports(self):
        c = self.customer()
        paid, pending = self.order(c, "BOOK002", 2), self.order(c, "BOOK001")
        self.verify(paid)
        d = self.call("get", "/api/admin/dashboard", self.admin, status=200).json()
        self.assertEqual((d["totals"]["revenue"], d["totals"]["orders"], d["totals"]["pendingPayments"]), (1300, 2, 1))
        self.assertEqual(d["recentOrders"][0]["orderId"], pending["orderId"])
        row = self.call("get", "/api/admin/customers", self.admin).json()["customers"][0]
        self.assertEqual((row["orders"], row["spending"]), (2, 1300))

        def report(name, query=""):
            return self.call("get", f"/api/admin/reports/{name}{query}", self.admin, status=200).json()

        self.assertEqual(report("overview")["sales"], {"paidOrders": 1, "pendingPayments": 1, "booksSold": 2,
                                                       "averageOrderValue": 1300})
        today = timezone.localdate().isoformat()  # Nepal date
        sales = report("sales", f"?from={today}&to={today}")
        self.assertEqual((sales["summary"]["revenue"], sales["daily"][0]["date"]), (1300, today))
        self.assertEqual(report("sales", "?from=2000-01-01&to=2000-01-02")["summary"]["revenue"], 0)
        self.assertEqual(report("payments")["summary"]["Paid"], {"count": 1, "amount": 1300})
        self.assertEqual(report("customers")["summary"]["totalSpending"], 1300)
        inventory = report("inventory")["summary"]
        self.assertEqual(inventory["available"] + inventory["low"] + inventory["soldOut"], inventory["titles"])
        self.assertEqual(report("grievances")["summary"]["total"], 0)
        self.call("get", "/api/admin/reports/secrets", self.admin, status=400)
        for bad in ["nonsense", "2026-13-45", ""]:
            self.call("get", f"/api/admin/reports/sales?from={bad}", self.admin, status=400)
        self.assertTrue(iso(timezone.now()).endswith("Z"))


class CatalogueTests(CatalogueBase):
    def get(self, url, status=200):
        return self.call("get", "/api/knowledge/" + url, status=status).json()

    def post(self, url, data, status=200):
        return self.call("post", "/api/knowledge/" + url, data=data, status=status).json()

    def test_pillars_topics_problems(self):
        self.assertEqual(len(self.get("pillars")["pillars"]), 4)
        topics = self.get("topics")["topics"]
        self.assertEqual(len(topics), 13)
        by_pillar = sum(len(self.get(f"topics?pillarId=PIL-00{i}")["topics"]) for i in range(1, 5))
        self.assertEqual(by_pillar, 13)
        self.assertEqual(len(self.get("problems")["problems"]), 40)

    def test_all_1000_books_are_reachable_by_pagination(self):
        seen = set()
        for page in range(1, 21):
            body = self.get(f"books?limit=50&page={page}")
            seen.update(b["knowledgeId"] for b in body["books"])
        self.assertEqual(len(seen), 1000)
        self.assertEqual(body["pagination"], {"page": 20, "limit": 50, "total": 1000, "pages": 20})
        self.assertEqual(len(self.get("books")["books"]), 20)
        self.assertEqual(len(self.get("books?limit=9999")["books"]), 50)

    def test_search_filters_and_detail(self):
        book = self.get("books/BK-0001")["book"]
        title, keyword = book["details"]["title"], book["details"]["seo"]["keywords"][0]
        for term in (title, keyword):
            self.assertGreater(self.get(f"books?q={term}")["pagination"]["total"], 0, term)
        topic, level = book["catalogue"]["classification"]["topics"][0], book["catalogue"]["learning"]["level"]
        found = self.get(f"books?topic={topic}&level={level}&limit=50")["books"]
        self.assertTrue(found)
        self.assertTrue(all(topic in b["catalogue"]["classification"]["topics"]
                            and b["catalogue"]["learning"]["level"] == level for b in found))
        self.assertEqual(self.get("books?q=zzzz_%25nothing")["pagination"]["total"], 0)
        self.get("books/BK-9999", 404)
        self.get("books/PIL-001", 404)

    def test_problem_matching_english_and_nepali(self):
        for text in ("My money runs out every month", "मेरो पैसा पुग्दैन"):
            matches = self.post("match-problem", {"text": text})["matches"]
            self.assertEqual(matches[0]["knowledgeId"], "PRB-001", text)
        self.assertEqual(self.post("match-problem", {"text": "qqqq"})["matches"], [])
        self.post("match-problem", {"text": "  "}, 400)

    def test_recommendations(self):
        body = self.get("problems/PRB-001/books")
        self.assertTrue(body["recommendations"])
        self.assertTrue(all(r["book"] for r in body["recommendations"]))
        concepts = body["problem"]["details"]["trigger_tokens"]["concept_ids"]
        result = self.post("recommendations", {"concepts": concepts, "userLevel": "beginner", "limit": 8})["recommendations"]
        self.assertEqual(len(result), 8)
        self.assertEqual([r["score"] for r in result], sorted((r["score"] for r in result), reverse=True))
        self.assertTrue(all(set(r["matchedConcepts"]) <= set(concepts) and r["matchedConcepts"] for r in result))
        self.post("recommendations", {"concepts": []}, 400)
        self.get("problems/PRB-999/books", 404)
