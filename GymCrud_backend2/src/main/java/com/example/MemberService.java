package com.example;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.List;

@Service
public class MemberService {

    @Autowired
    private MainRepo repository;

    public Member addMember(Member member) {

        LocalDate joinDate = member.getJoiningDate();
        LocalDate endDate = joinDate;

        switch (member.getPlan()) {
            case "1 month":
                endDate = joinDate.plusMonths(1);
                break;
            case "3 months":
                endDate = joinDate.plusMonths(3);
                break;
            case "6 months":
                endDate = joinDate.plusMonths(6);
                break;
            case "1 year":
                endDate = joinDate.plusYears(1);
                break;
        }

        member.setEndDate(endDate);

        return repository.save(member);
    }

    public List<Member> getAllMembers() {
        return repository.findAll();
    }

    public void deleteMember(Long id) {
        repository.deleteById(id);
    }
    
    
 // --- UPDATE MEMBER (Here is where it belongs!) ---
    public Member updateMember(Long id, Member updatedMember) {
        // Find the existing member in the database
        Member existingMember = repository.findById(id).orElseThrow();
        
        // Update their details
        existingMember.setFirstName(updatedMember.getFirstName());
        existingMember.setLastName(updatedMember.getLastName());
        existingMember.setName(updatedMember.getName());
        existingMember.setAge(updatedMember.getAge());
        existingMember.setContact(updatedMember.getContact());
        existingMember.setPlan(updatedMember.getPlan());
        existingMember.setJoiningDate(updatedMember.getJoiningDate());
        
        // Recalculate end date based on new plan
        LocalDate joinDate = updatedMember.getJoiningDate();
        LocalDate endDate = joinDate;
        switch (updatedMember.getPlan()) {
            case "1 month": endDate = joinDate.plusMonths(1); break;
            case "3 months": endDate = joinDate.plusMonths(3); break;
            case "6 months": endDate = joinDate.plusMonths(6); break;
            case "1 year": endDate = joinDate.plusYears(1); break;
        }
        existingMember.setEndDate(endDate);

        // Save the updated member back to the database
        return repository.save(existingMember);
    }
}