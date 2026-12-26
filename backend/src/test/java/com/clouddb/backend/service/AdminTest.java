package com.clouddb.backend.service;

import com.clouddb.backend.config.SecurityConfig;
import com.clouddb.backend.controller.AdminController;
import com.clouddb.backend.entity.*;
import com.clouddb.backend.repository.*;
import com.clouddb.backend.dto.CreateDatabaseRequest;
import java.util.Optional;
import java.util.Base64;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.*;
import org.springframework.data.domain.*;
import org.springframework.mock.web.MockServletContext;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.SimpleTransactionStatus;
import org.springframework.web.context.support.AnnotationConfigWebApplicationContext;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.config.annotation.EnableWebMvc;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class AdminTest {
    final UserRepository users = mock(UserRepository.class);
    final DatabaseRepository dbs = mock(DatabaseRepository.class);
    final ProvisionService provision = mock(ProvisionService.class);
    final AdminService admin = new AdminService(users, dbs, provision, 3);

    static User user(long id, String role) {
        User u = new User();
        u.setId(id);
        u.setRole(role);
        u.setPasswordHash("private-hash");
        return u;
    }
    @Test void lockAndUnlock() {
        when(users.lockAccount(2L)).thenReturn(Optional.of(user(2,"USER")));
        when(users.saveAndFlush(any())).thenAnswer(i -> i.getArgument(0));
        assertEquals("DISABLED", admin.changeStatus(1L,2L,"DISABLED").status());
        assertEquals("ACTIVE", admin.changeStatus(1L,2L,"ACTIVE").status());
    }
    @Test void protectedAccounts() {
        when(users.lockAccount(1L)).thenReturn(Optional.of(user(1,"USER")));
        when(users.lockAccount(2L)).thenReturn(Optional.of(user(2,"ADMIN")));
        for (long id : new long[]{1,2})
            assertEquals(403,assertThrows(ResponseStatusException.class,
                () -> admin.changeStatus(1L,id,"DISABLED")).getStatusCode().value());
        verify(users,never()).saveAndFlush(any());
    }
    @Test void badRequests() {
        assertThrows(ResponseStatusException.class, () -> admin.changeStatus(1L,2L,"ADMIN"));
        assertThrows(ResponseStatusException.class, () -> admin.accounts("","","",0,101));
        assertThrows(ResponseStatusException.class, () -> admin.databases("","BAD",null,0,10));
        assertThrows(ResponseStatusException.class, () -> admin.database(88L));
    }
    @Test void scopedSize() {
        var db = new DatabaseMetadata();
        db.setStatus("ACTIVE");
        db.setDatabaseName("sample");
        when(dbs.findById(9L)).thenReturn(Optional.of(db));
        when(dbs.findByIdAndOwner_Id(9L,2L)).thenReturn(Optional.of(db));
        when(provision.sizeBytes("sample",9L)).thenReturn(256L);
        assertEquals(404, assertThrows(ResponseStatusException.class, () -> admin.size(9L,3L,false)).getStatusCode().value());
        verifyNoInteractions(provision);
        assertEquals(256L,admin.size(9L,2L,false).sizeBytes());
        assertEquals(256L,admin.size(9L,1L,true).sizeBytes());
    }
    @Test void quotaStopsBeforeDdl() {
        var tx = mock(PlatformTransactionManager.class);
        when(tx.getTransaction(any())).thenReturn(new SimpleTransactionStatus());
        when(users.lockAccount(2L)).thenReturn(Optional.of(user(2,"USER")));
        when(dbs.countByOwner_IdAndStatusNot(2L,"FAILED")).thenReturn(3L);
        var svc = new DatabaseService(dbs,users,provision,tx);
        assertEquals(409,assertThrows(ResponseStatusException.class,
                () -> svc.createDatabase(2L,new CreateDatabaseRequest("sample",null))).getStatusCode().value());
        verify(provision,never()).createDatabase(anyString(),anyLong());
    }
    @org.springframework.boot.test.context.TestConfiguration
    @EnableWebMvc
    @Import({SecurityConfig.class,AdminController.class})
    static class Web {
        @Bean UserRepository users() { return mock(UserRepository.class); }
        @Bean JwtService jwt() {return new JwtService(Base64.getEncoder().encodeToString(new byte[32]),60000);}
        @Bean AdminService service(UserRepository users) {
            return new AdminService(users,mock(DatabaseRepository.class),mock(ProvisionService.class),3);
        }
    }
    @Test void httpPermissionsAndRevocation() throws Exception {
        try (var ctx = new AnnotationConfigWebApplicationContext()) {
            ctx.setServletContext(new MockServletContext());
            ctx.register(Web.class);
            ctx.refresh();
            var repo=ctx.getBean(UserRepository.class);
            var jwt=ctx.getBean(JwtService.class);
            User target=user(2,"USER");
            when(repo.findById(1L)).thenReturn(Optional.of(user(1,"ADMIN")));
            when(repo.findById(2L)).thenReturn(Optional.of(target));
            when(repo.lockAccount(2L)).thenReturn(Optional.of(target));
            when(repo.saveAndFlush(any())).thenAnswer(i -> i.getArgument(0));
            when(repo.search(eq(""),eq(""),eq(""),any())).thenReturn(new PageImpl<>(List.of(target)));
            var mvc=MockMvcBuilders.webAppContextSetup(ctx)
                .addFilters(ctx.getBean("springSecurityFilterChain",jakarta.servlet.Filter.class)).build();
            String a="Bearer "+jwt.generateToken(1L), b="Bearer "+jwt.generateToken(2L);
            String url="/api/admin/users";
            mvc.perform(get(url)).andExpect(status().isUnauthorized());
            mvc.perform(get(url).header("Authorization",b)).andExpect(status().isForbidden());
            String result=mvc.perform(get(url).header("Authorization",a)).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
            assertFalse(result.contains("private-hash"));
            assertTrue(result.contains("totalElements"));
            mvc.perform(get("/api/admin/statistics").header("Authorization",a)).andExpect(status().isOk());
            mvc.perform(patch(url+"/2/status").header("Authorization",b).contentType("application/json")
                .content("{\"status\":\"DISABLED\"}")).andExpect(status().isForbidden());
            mvc.perform(patch(url+"/2/status").header("Authorization",a).contentType("application/json")
                .content("{\"status\":\"DISABLED\"}")).andExpect(status().isOk());
            mvc.perform(get(url).header("Authorization",b)).andExpect(status().isUnauthorized());
        }
    }
}
