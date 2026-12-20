package dz.benkadourkhaled.security.config;

import dz.benkadourkhaled.security.entities.Category;
import dz.benkadourkhaled.security.entities.Privilege;
import dz.benkadourkhaled.security.entities.Role;
import dz.benkadourkhaled.security.entities.User;
import dz.benkadourkhaled.security.repository.CategoryRepository;
import dz.benkadourkhaled.security.repository.PrivilegeRepository;
import dz.benkadourkhaled.security.repository.RoleRepository;
import dz.benkadourkhaled.security.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Component
@RequiredArgsConstructor
public class DataInitializer implements CommandLineRunner {

    private final PrivilegeRepository privilegeRepository;
    private final RoleRepository roleRepository;
    private final UserRepository userRepository;
    private final CategoryRepository categoryRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    public void run(String... args) {
        List<String> privilegeNames = Arrays.asList(
                "READ_PRIVILEGE", "WRITE_PRIVILEGE", "UPDATE_PRIVILEGE", "DELETE_PRIVILEGE");

        for (String name : privilegeNames) {
            privilegeRepository.findByName(name)
                    .orElseGet(() -> privilegeRepository.save(Privilege.builder().name(name).build()));
        }

        Privilege read = privilegeRepository.findByName("READ_PRIVILEGE").orElseThrow();
        Privilege write = privilegeRepository.findByName("WRITE_PRIVILEGE").orElseThrow();
        Privilege update = privilegeRepository.findByName("UPDATE_PRIVILEGE").orElseThrow();
        Privilege delete = privilegeRepository.findByName("DELETE_PRIVILEGE").orElseThrow();

        Role userRole = upsertRole("USER", new LinkedHashSet<>(Arrays.asList(read, write)));
        Role supervisorRole = upsertRole("SUPERVISOR", new LinkedHashSet<>(Arrays.asList(read, write, update)));
        Role adminRole = upsertRole("ADMIN", new LinkedHashSet<>(Arrays.asList(read, write, update, delete)));

        seedUser("Amine", "Khelifi", "agent@cnas.dz", "agent123", userRole);
        seedUser("Yasmine", "Boudali", "superviseur@cnas.dz", "super123", supervisorRole);
        seedUser("Karim", "Meziane", "admin@cnas.dz", "admin123", adminRole);

        seedCategory("carte-chifa", "Carte Chifa", "بطاقة الشفاء", "primary", "CreditCard", 0);
        seedCategory("affiliation", "Affiliation", "الانتساب", "secondary", "UserPlus", 1);
        seedCategory("remboursement", "Remboursements", "التعويضات", "accent", "Receipt", 2);
        seedCategory("maternite", "Maternité", "الأمومة", "success", "Baby", 3);
        seedCategory("indemnites", "Indemnités journalières", "التعويضات اليومية", "warning", "CalendarDays", 4);
        seedCategory("at-mp", "AT/MP", "حوادث العمل/الأمراض المهنية", "error", "AlertTriangle", 5);
        seedCategory("employeurs", "Employeurs", "أرباب العمل", "secondary", "Building2", 6);
        seedCategory("services-en-ligne", "Services en ligne", "الخدمات عبر الإنترنت", "primary", "Globe", 7);
        seedCategory("reclamations", "Réclamations et recours", "التظلمات والطعون", "accent", "Scale", 8);
        seedCategory("infos-generales", "Informations générales", "معلومات عامة", "neutral", "Info", 9);
    }

    private Role upsertRole(String name, Set<Privilege> privileges) {
        Role role = roleRepository.findByName(name).orElseGet(() -> Role.builder().name(name).build());
        role.setPrivileges(privileges);
        return roleRepository.save(role);
    }

    private void seedUser(String firstname, String lastname, String email, String rawPassword, Role role) {
        if (userRepository.findByEmail(email).isPresent()) {
            return;
        }
        User user = User.builder()
                .firstname(firstname)
                .lastname(lastname)
                .email(email)
                .password(passwordEncoder.encode(rawPassword))
                .role(role)
                .build();
        userRepository.save(user);
    }

    private void seedCategory(String code, String labelFr, String labelAr,
                              String color, String icon, int sortOrder) {
        if (categoryRepository.findByCode(code).isPresent()) {
            return;
        }
        Category category = Category.builder()
                .code(code)
                .labelFr(labelFr)
                .labelAr(labelAr)
                .color(color)
                .icon(icon)
                .active(true)
                .sortOrder(sortOrder)
                .build();
        categoryRepository.save(category);
    }
}
