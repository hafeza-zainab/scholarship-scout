"""Build the narrated demo with Pillow and FFmpeg compiled with libflite."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "submission"
FONT = Path("C:/Windows/Fonts")
W, H = 1280, 720
BG, INK, GREEN, MUTED = "#edf3ef", "#173b36", "#22685e", "#4d645e"
SLIDES = [
    ("Scholarship Scout", "Review a posting, line by line.",
     "Scholarship postings can be hard to compare. Scholarship Scout helps students review the words in a posting before contacting the provider.", None),
    ("1. Set your profile", "Country · Course · Year",
     "Start with your country, course and year. Paste the posting, or load the fictional sample. For this example, the profile is Canada and History, with the year left blank.", None),
    ("2. Read the results", "A failed rule stays visible.",
     "The country matches, but the course does not match. Each verdict appears beside the original line. The missing year and the leadership requirement remain unknown.", "sample-result.jpg"),
    ("3. Check the details", "Dates and documents have quotes.",
     "The deadline and required documents also show their source lines. Read each quote and confirm the requirements with the scholarship provider.", "sample-result.jpg"),
    ("Review before saving", "Confirm where the review goes.",
     "When I select save, the dialog shows the details and the destination. I can cancel or confirm. Confirming saves the review in this browser, where I can update the document checklist.", "confirmation.jpg"),
    ("Optional assistant", "Your chosen AI provider",
     "The optional assistant has a planner and two specialists for intake and documents. Messages and page data go to the chosen provider. Live AI has not been verified.", None),
    ("Review with confidence", "Read the line. Confirm with the provider.",
     "The code computes the verdicts from supported quotes. Unknown means more review is needed. Scholarship Scout helps organize the review. Built with Codex.", "mobile-360.jpg"),
]

def font(size, bold=False):
    return ImageFont.truetype(str(FONT / ("segoeuib.ttf" if bold else "segoeui.ttf")), size)

def wrap(draw, text, face, width):
    lines = []
    for word in text.split():
        trial = (lines[-1] + " " + word) if lines else word
        if lines and draw.textlength(trial, font=face) <= width:
            lines[-1] = trial
        else:
            lines.append(word)
    return lines

def lines(draw, text, xy, face, width, color, gap):
    x, y = xy
    for line in wrap(draw, text, face, width):
        draw.text((x, y), line, font=face, fill=color)
        y += gap
    return y

def slide(index, title, sub, picture):
    im = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, W, 74), fill=INK)
    d.text((36, 17), "SCHOLARSHIP SCOUT", font=font(25, True), fill="white")
    d.text((1015, 20), "DEMO  /  " + str(index + 1).zfill(2), font=font(21), fill="#c8e4d8")
    lines(d, title, (36, 154), font(37, True), 302, INK, 48)
    lines(d, sub, (36, 325), font(25), 300, MUTED, 34)
    d.rounded_rectangle((36, 586, 306, 632), radius=20, fill=GREEN)
    d.text((55, 594), "Built with Codex", font=font(21, True), fill="white")
    d.rounded_rectangle((355, 110, 1250, 665), radius=22, fill="white")
    if picture:
        with Image.open(OUT / picture) as source:
            source = ImageOps.contain(source.convert("RGB"), (860, 515))
            im.paste(source, (802 - source.width // 2, 388 - source.height // 2))
    else:
        labels = (["Country", "Course", "Year", "Paste posting", "Check posting"]
                  if index == 1 else
                  ["Planner", "Intake · quoted rules", "Documents · checklist", "Visitor chooses provider"]
                  if index == 5 else
                  ["Profile", "Posting", "Quoted results", "Saved reviews"])
        for i, label in enumerate(labels):
            y = 145 + i * 95
            d.rounded_rectangle((405, y, 1195, y + 75), radius=14, fill="#e4eee8")
            d.text((430, y + 16), label, font=font(28, True), fill=GREEN)
    d.rectangle((0, 708, W * (index + 1) // len(SLIDES), H), fill=GREEN)
    return im

def thumbnail():
    im = Image.new("RGB", (W, H), INK)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((710, 100, 1225, 620), radius=38, fill="#e4eee8")
    for i, (label, color) in enumerate([("Matches", "#216a4f"), ("Does not match", "#9b4035"), ("Unknown", "#765921")]):
        y = 155 + i * 140
        d.rounded_rectangle((745, y, 1190, y + 110), radius=20, fill="white")
        d.text((770, y + 29), label, font=font(32, True), fill=color)
    d.text((55, 72), "STUDENT TOOL", font=font(25, True), fill="#9ed5bf")
    d.text((48, 175), "Scholarship", font=font(72, True), fill="white")
    d.text((48, 265), "Scout", font=font(90, True), fill="white")
    lines(d, "Check the posting. See the quotes.", (55, 435), font(33), 590, "#c8e4d8", 45)
    im.save(OUT / "thumbnail.jpg", quality=92)

def main():
    thumbnail()
    with tempfile.TemporaryDirectory(dir=ROOT) as tmp:
        work = Path(tmp)
        for i, (title, sub, narration, pic) in enumerate(SLIDES):
            slide(i, title, sub, pic).save(work / f"slide{i}.png")
            (work / f"narration{i}.txt").write_text(narration, encoding="utf-8")
            subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "lavfi",
                "-i", f"flite=textfile=narration{i}.txt:voice=slt",
                "-ar", "24000", f"voice{i}.wav"], cwd=work, check=True)
        import wave
        for i in range(len(SLIDES)):
            with wave.open(str(work / f"voice{i}.wav")) as wav:
                duration = wav.getnframes() / wav.getframerate() + 0.8
            subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-loop", "1",
                "-i", str(work / f"slide{i}.png"), "-i", str(work / f"voice{i}.wav"),
                "-t", str(duration), "-r", "25", "-c:v", "libx264", "-preset", "fast",
                "-tune", "stillimage", "-pix_fmt", "yuv420p", "-c:a", "aac",
                "-af", "apad", "-b:a", "128k", str(work / f"part{i}.mp4")], check=True)
        (work / "concat.txt").write_text("".join(f"file 'part{i}.mp4'\n" for i in range(len(SLIDES))), encoding="utf-8")
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0",
            "-i", str(work / "concat.txt"), "-c", "copy", "-movflags", "+faststart",
            str(OUT / "scholarship-scout-demo.mp4")], check=True)

if __name__ == "__main__":
    main()
