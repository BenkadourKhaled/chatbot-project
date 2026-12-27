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

        seedUser("Amine", "Khelifi", "agent@demo.example", "agent123", userRole);
        seedUser("Yasmine", "Boudali", "superviseur@demo.example", "super123", supervisorRole);
        seedUser("Karim", "Meziane", "admin@demo.example", "admin123", adminRole);

        seedCategory("comptes", "Comptes & accès", "الحسابات والوصول", "primary", "UserPlus", 0);
        seedCategory("facturation", "Facturation", "الفوترة", "secondary", "Receipt", 1);
        seedCategory("paiements", "Paiements", "المدفوعات", "accent", "HandCoins", 2);
        seedCategory("commandes", "Commandes", "الطلبات", "success", "ClipboardList", 3);
        seedCategory("contrats", "Contrats & abonnements", "العقود والاشتراكات", "primary", "FileText", 4);
        seedCategory("support", "Support technique", "الدعم الفني", "error", "Wrench", 5);
        seedCategory("services-en-ligne", "Services en ligne", "الخدمات عبر الإنترنت", "primary", "MonitorSmartphone", 6);
        seedCategory("rendez-vous", "Rendez-vous", "المواعيد", "success", "CalendarDays", 7);
        seedCategory("reclamations", "Réclamations", "الشكاوى والتظلمات", "accent", "Scale", 8);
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
