package dz.benkadourkhaled.security.config;

import lombok.extern.slf4j.Slf4j;
import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.output.MigrateResult;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import javax.sql.DataSource;

@Slf4j
@Configuration
public class FlywayMigrationConfig {

    @Bean
    public SmartInitializingSingleton flywayMigration(DataSource dataSource) {
        return () -> {
            MigrateResult result = Flyway.configure()
                    .dataSource(dataSource)
                    .locations("classpath:db/migration")
                    .baselineOnMigrate(true)
                    .load()
                    .migrate();
            if (result.migrationsExecuted == 0) {
                log.info("Flyway: up to date (0 migration applied)");
            } else {
                log.info("Flyway: {} migration(s) applied, schema version {}",
                        result.migrationsExecuted, result.targetSchemaVersion);
            }
        };
    }
}
