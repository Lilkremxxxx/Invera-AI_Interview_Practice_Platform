import os
import sys
import unicodedata

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "BE"))

from app.core.text_processing import sanitize_user_text
from app.services.scoring import _detect_question_type, _detect_task_type

TECH, FINANCE, BUSINESS = "technology", "finance", "business"

# (question, category, role, major, the type a careful human would give)
QUESTIONS = [
    ("Tell me about a time you disagreed with a teammate.", "Teamwork", "backend", TECH, "behavioral"),
    ("Kể về một lần bạn phải làm việc với deadline rất gấp.", "Kinh nghiệm", "backend", TECH, "behavioral"),
    ("How did you handle negative feedback from a customer?", "Experience", "sales_representative", TECH, "behavioral"),
    ("Sếp giao thêm việc gấp khi bạn đang quá tải. Bạn sẽ làm gì?", "Hành vi", "frontend", TECH, "behavioral"),
    ("Which project are you most proud of, and why?", "Behavioral", "fullstack", TECH, "behavioral"),
    ("Use the STAR method to describe a conflict you resolved.", "Soft Skills", "accountant", FINANCE, "behavioral"),
    ("How would you start a new service?", "Fundamentals", "backend", TECH, "theory"),
    ("What does a startup need before it raises a seed round?", "Fundraising", "financial_analyst", FINANCE, "business_case"),
    ("What is a star schema and when would you use one?", "Data Warehousing", "data_scientist", TECH, "theory"),
    ("Làm thế nào bạn tối ưu hiệu năng của một trang React?", "Performance", "frontend", TECH, "theory"),
    ("Phân tích hành vi người dùng giúp gì cho việc thiết kế giao diện?", "User Research", "ux_designer", TECH, "theory"),
    ("What are behavioral design patterns? Give an example.", "Design Patterns", "backend", TECH, "theory"),
    ("Design a URL shortener that handles 10,000 requests per second.", "System Design", "backend", TECH, "system_design"),
    ("Thiết kế hệ thống đặt vé xem phim chịu tải cao.", "Backend", "backend", TECH, "system_design"),
    ("How would you split a monolith into microservices?", "Backend", "fullstack", TECH, "system_design"),
    ("How does a distributed cache stay consistent?", "Backend", "backend", TECH, "system_design"),
    ("Bạn xử lý giao dịch phân tán giữa hai dịch vụ như thế nào?", "Backend", "backend", TECH, "system_design"),
    ("How would you scale an API to one million users?", "Performance", "backend", TECH, "system_design"),
    ("How would you build a distributed message queue?", "Backend", "backend", TECH, "system_design"),
    ("What makes a distributed rate limiter hard to get right?", "Backend", "backend", TECH, "system_design"),
    ("Lưu trữ phân tán đảm bảo tính nhất quán như thế nào?", "Backend", "backend", TECH, "system_design"),
    ("Write a function that reverses a linked list.", "Fundamentals", "backend", TECH, "coding"),
    ("Viết một hàm Python kiểm tra chuỗi đối xứng.", "Python", "backend", TECH, "coding"),
    ("Giải thích thuật toán sắp xếp nhanh và khi nào nên dùng.", "Kiến thức cơ bản", "backend", TECH, "coding"),
    ("Which algorithms can detect a cycle in a graph?", "Fundamentals", "backend", TECH, "coding"),
    ("What is the complexity of binary search?", "Fundamentals", "backend", TECH, "coding"),
    ("An endpoint returns HTTP 500. How do you find the cause?", "Debugging", "backend", TECH, "coding"),
    ("What is the difference between HTTP status codes 401 and 403?", "Web Concepts", "backend", TECH, "theory"),
    ("Git giúp nhiều lập trình viên làm việc cùng nhau như thế nào?", "Công cụ", "frontend", TECH, "theory"),
    ("How does base64 encoding work?", "Fundamentals", "backend", TECH, "theory"),
    ("Ba báo cáo tài chính chính liên kết với nhau như thế nào?", "Financial Statements", "financial_analyst", FINANCE, "business_case"),
    ("A retailer's profit fell 20% in a year. How would you find out why?", "Analysis", "business_analyst", BUSINESS, "business_case"),
    ("Walk me through a business case for replacing our CRM.", "Sales", "sales_representative", TECH, "business_case"),
    ("Case study: một chuỗi cà phê muốn mở thêm 50 cửa hàng. Bạn tư vấn gì?", "Phân tích", "operations_analyst", BUSINESS, "business_case"),
    ("What is a use case diagram?", "UML", "backend", TECH, "theory"),
    ("Which edge cases would you test in a login form?", "Testing", "frontend", TECH, "theory"),
    ("What should an audit log record for admin actions?", "Security", "backend", TECH, "theory"),
    ("How would you prioritise features on next quarter's roadmap?", "Planning", "product_manager", TECH, "product_strategy"),
    ("Bạn sẽ định giá một gói dịch vụ mới như thế nào?", "Định giá", "product_manager", TECH, "product_strategy"),
    ("Which channels would you use to reach university students?", "Campaigns", "marketing_executive", BUSINESS, "product_strategy"),
    ("What goes into a go-to-market plan?", "Sales", "sales_representative", TECH, "product_strategy"),
    ("Xây dựng chiến lược sản phẩm cho thị trường mới như thế nào?", "Phân tích", "business_analyst", BUSINESS, "product_strategy"),
    ("How would you measure the success of a new feature?", "Product Strategy", "data_scientist", TECH, "product_strategy"),
    ("What happens in production deploys?", "DevOps", "devops_engineer", TECH, "theory"),
    ("How do you respond to a production incident?", "Operations", "devops_engineer", TECH, "theory"),
    ("How is the dot product of two vectors computed?", "Linear Algebra", "machine_learning_engineer", TECH, "theory"),
    ("Which caching strategy suits read-heavy data?", "Performance", "backend", TECH, "theory"),
    ("Làm sao định vị một phần tử bằng CSS Grid?", "CSS", "frontend", TECH, "theory"),
]

# Still wrong: keywords cannot tell these apart without guessing. All but the last two were wrong before too. Those two
# are the price of reading "product" and "code" only in the category, which fixes "dot product" and "status code".
KNOWN_MISSES = [
    ("What does it mean for data to be normally distributed?", "Statistics", "data_scientist", TECH, "theory"),
    ("Biểu đồ phân tán cho biết điều gì về hai biến?", "Thống kê", "data_scientist", TECH, "theory"),
    ("Describe a situation where you would choose NoSQL over SQL.", "Database", "backend", TECH, "theory"),
    ("What are economies of scale and how do they affect pricing?", "Microeconomics", "business_analyst", BUSINESS, "business_case"),
    ("Describe a time you had to learn a new tool quickly.", "Experience", "backend", TECH, "behavioral"),
    ("Which metrics tell you that a product is healthy?", "Analytics", "data_scientist", TECH, "product_strategy"),
    ("How would you refactor code that nobody understands?", "Maintenance", "backend", TECH, "coding"),
]


@pytest.mark.parametrize(
    "question, category, role, major, expected",
    QUESTIONS
    + [pytest.param(*row, marks=pytest.mark.xfail(strict=True, reason="keywords are not enough")) for row in KNOWN_MISSES],
)
def test_question_gets_the_type_a_careful_human_would_give(question, category, role, major, expected):
    assert _detect_task_type(category, question, role, major) == expected


@pytest.mark.parametrize("form", ["NFC", "NFD"])
@pytest.mark.parametrize(
    "question, expected",
    [
        ("THIẾT KẾ HỆ THỐNG đặt vé", "system_design"),
        ("Hãy VIẾT MỘT HÀM tính tổng", "coding"),
        ("Phân khúc khách hàng nào phù hợp?", "product_strategy"),
        ("(Roadmap)", "product_strategy"),
    ],
)
def test_matching_ignores_case_punctuation_and_unicode_form(form, question, expected):
    assert _detect_task_type("", unicodedata.normalize(form, question), "backend", TECH) == expected


@pytest.mark.parametrize("line_break", ["\n", "\r\n", "\r", "\n\n", "\u2028"])
def test_sanitizing_keeps_the_words_around_a_line_break_apart(line_break):
    assert sanitize_user_text(f"I used a queue{line_break}State lives in Redis") == "I used a queue State lives in Redis"


def test_a_keyword_at_the_end_of_a_line_is_found_after_sanitizing():
    question = sanitize_user_text("Explain hexagonal architecture\nGive one example")
    assert _detect_task_type("Backend", question, "backend", TECH) == "system_design"


def test_a_category_written_as_an_identifier_still_matches():
    assert _detect_task_type("system_design", "Design a chat app.", "backend", TECH) == "system_design"


@pytest.mark.parametrize(
    "question, category, expected",
    [
        ("How would you start a new service?", "Fundamentals", "technical_general"),
        ("Kể về một lần bạn mắc lỗi.", "Kinh nghiệm", "behavioral"),
        ("Bạn sẽ làm gì khi bị quá tải?", "Hành vi", "behavioral"),
        ("How do databases use indexes?", "Backend", "database"),
    ],
)
def test_the_outline_type_follows_the_same_behavioral_rule(question, category, expected):
    assert _detect_question_type(category, question) == expected
