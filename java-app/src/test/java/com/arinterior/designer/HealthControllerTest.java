package com.arinterior.designer;

import static org.assertj.core.api.Assertions.assertThat;

import com.arinterior.designer.api.HealthController;
import org.junit.jupiter.api.Test;

class HealthControllerTest {
    @Test
    void reportsHealthyServiceAndTimestamp() {
        var response = new HealthController().health();

        assertThat(response).containsEntry("status", "healthy");
        assertThat(response).containsEntry("service", "AR Interior Designer Java");
        assertThat(response.get("timestamp").toString()).isNotBlank();
    }
}
