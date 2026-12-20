package dz.benkadourkhaled.security.service;

import dz.benkadourkhaled.security.config.KbProperties;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import net.sourceforge.tess4j.Tesseract;
import net.sourceforge.tess4j.TesseractException;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.rendering.ImageType;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.stereotype.Component;

import java.awt.image.BufferedImage;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class KbPdfExtractor {

    private final KbProperties properties;

    public Extraction extract(Path path) throws IOException {
        List<PageText> pages = new ArrayList<>();
        int ocrPages = 0;

        try (PDDocument document = Loader.loadPDF(path.toFile())) {
            int pageCount = document.getNumberOfPages();
            Tesseract tesseract = ocrEnabled() ? newTesseract() : null;
            PDFRenderer renderer = tesseract == null ? null : new PDFRenderer(document);

            for (int index = 0; index < pageCount; index++) {
                String nativeText = nativeText(document, index);
                String text = nativeText;
                boolean ocr = false;

                if (tesseract != null && nativeText.strip().length() < properties.getOcrMinTextChars()
                        && index < properties.getOcrMaxPages()) {
                    String ocrText = ocrPage(tesseract, renderer, index);
                    if (!ocrText.isBlank()) {
                        text = ocrText;
                        ocr = true;
                        ocrPages++;
                    }
                }

                pages.add(new PageText(index + 1, text, ocr));
            }
        }
        return new Extraction(pages, ocrPages);
    }

    private String nativeText(PDDocument document, int pageIndex) {
        try {
            PDFTextStripper stripper = new PDFTextStripper();
            stripper.setSortByPosition(true);
            stripper.setStartPage(pageIndex + 1);
            stripper.setEndPage(pageIndex + 1);
            return stripper.getText(document);
        } catch (IOException | RuntimeException e) {
            log.warn("KB native text extraction failed on page {}: {}", pageIndex + 1, e.getClass().getSimpleName());
            return "";
        }
    }

    private String ocrPage(Tesseract tesseract, PDFRenderer renderer, int pageIndex) {
        try {
            BufferedImage image = renderer.renderImageWithDPI(
                    pageIndex, properties.getOcrDpi(), ImageType.RGB);
            return tesseract.doOCR(image);
        } catch (IOException | TesseractException | RuntimeException e) {
            log.warn("KB OCR failed on page {}: {}", pageIndex + 1, e.getClass().getSimpleName());
            return "";
        }
    }

    private boolean ocrEnabled() {
        if (!properties.isOcrEnabled()) return false;
        Path data = Path.of(properties.getTessdataDir()).toAbsolutePath().normalize();
        if (!Files.isDirectory(data)) {
            log.warn("KB OCR disabled: tessdata directory not found ({})", data);
            return false;
        }
        boolean fra = Files.exists(data.resolve("fra.traineddata"));
        boolean ara = Files.exists(data.resolve("ara.traineddata"));
        if (!fra && !ara) {
            log.warn("KB OCR disabled: no fra/ara traineddata in {}", data);
            return false;
        }
        return true;
    }

    private Tesseract newTesseract() {
        Tesseract tesseract = new Tesseract();
        tesseract.setDatapath(Path.of(properties.getTessdataDir()).toAbsolutePath().normalize().toString());
        tesseract.setLanguage(properties.getOcrLanguages());
        tesseract.setOcrEngineMode(1); // LSTM only (best accuracy on modern Tesseract).
        tesseract.setPageSegMode(3);   // Fully automatic page segmentation.
        return tesseract;
    }

    public record Extraction(List<PageText> pages, int ocrPages) {

        public boolean isEmpty() {
            return pages.stream().allMatch(page -> page.text() == null || page.text().isBlank());
        }

        public int textChars() {
            return pages.stream()
                    .map(PageText::text)
                    .filter(text -> text != null)
                    .mapToInt(text -> text.strip().length())
                    .sum();
        }
    }
}
