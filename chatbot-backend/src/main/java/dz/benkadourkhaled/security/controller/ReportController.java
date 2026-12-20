package dz.benkadourkhaled.security.controller;

import dz.benkadourkhaled.security.entities.QaReport;
import dz.benkadourkhaled.security.payload.request.QaReportRequest;
import dz.benkadourkhaled.security.service.ReportService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/reports")
@RequiredArgsConstructor
@Tag(name = "Reports", description = "Reports on published Q/R")
public class ReportController {

    private final ReportService reportService;

    @GetMapping
    public List<QaReport> list(@RequestParam(name = "qa_id", required = false) UUID qaId) {
        return reportService.list(qaId);
    }

    @PostMapping
    public ResponseEntity<QaReport> create(@Valid @RequestBody QaReportRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(reportService.create(request));
    }
}
