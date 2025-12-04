// assignmentManager.js

// =====================
// Observer
// =====================
class Observer {
  /**
   * Notify about a status change on an assignment for a student
   */
  notify(studentName, assignmentName, status) {
    let msg = "";

    switch (status) {
      case "released":
        msg = `Observer → ${studentName}, ${assignmentName} has been released.`;
        break;
      case "working":
        msg = `Observer → ${studentName} is working on ${assignmentName}.`;
        break;
      case "submitted":
        msg = `Observer → ${studentName} has submitted ${assignmentName}.`;
        break;
      case "Pass":
        msg = `Observer → ${studentName} has passed ${assignmentName}.`;
        break;
      case "Fail":
        msg = `Observer → ${studentName} has failed ${assignmentName}.`;
        break;
      case "final reminder":
        msg = `Observer → ${studentName}, final reminder for ${assignmentName}.`;
        break;
      default:
        msg = `Observer → ${studentName}, ${assignmentName} status: ${status}`;
    }

    console.log(msg);
  }
}

// =====================
// Assignment
// =====================
class Assignment {
  #grade;

  /**
   * @param {string} assignmentName
   * @param {string} status  initial status (default "released")
   */
  constructor(assignmentName, status = "released") {
    this.assignmentName = assignmentName;
    this.status = status;
    this.#grade = null; // private grade, only accessible via methods
  }

  /**
   * Set grade (0–100) and automatically update status to Pass/Fail
   */
  setGrade(grade) {
    this.#grade = grade;
    if (grade > 50) {          // "over 50" = Pass, per spec
      this.status = "Pass";
    } else {
      this.status = "Fail";
    }
  }

  /**
   * Get raw numeric grade value or null if not graded
   */
  getGradeValue() {
    return this.#grade;
  }
}

// =====================
// Student
// =====================
class Student {
  /**
   * @param {string} fullName
   * @param {string} email
   * @param {Observer} observer
   */
  constructor(fullName, email, observer) {
    this.fullName = fullName;
    this.email = email;
    this.assignmentStatuses = []; // array of Assignment objects
    this.overallGrade = null;
    this.observer = observer;

    // Track timers for "startWorking" so reminders can preempt them
    this._workTimers = new Map(); // { assignmentName -> timeoutId }
  }

  setFullName(name) {
    this.fullName = name;
  }

  setEmail(email) {
    this.email = email;
  }

  // ----- Internal helpers -----

  // Find assignment object by name
  _findAssignment(name) {
    return this.assignmentStatuses.find(
      (a) => a.assignmentName === name
    );
  }

  // Ensure assignment exists; if not, create it and notify observer
  _ensureAssignment(name, statusIfCreated = "released") {
    let assignment = this._findAssignment(name);
    if (!assignment) {
      assignment = new Assignment(name, statusIfCreated);
      this.assignmentStatuses.push(assignment);
      if (this.observer) {
        this.observer.notify(this.fullName, name, assignment.status);
      }
    }
    return assignment;
  }

  /**
   * updateAssignmentStatus(name, grade?)
   * If grade is provided, sets grade (and status Pass/Fail).
   * If assignment does not exist, it is created with "released" status.
   */
  updateAssignmentStatus(name, grade) {
    const hasGrade = typeof grade === "number";

    const assignment = this._ensureAssignment(name, "released");

    if (hasGrade) {
      assignment.setGrade(grade);
      if (this.observer) {
        this.observer.notify(this.fullName, name, assignment.status);
      }
    }
  }

  /**
   * getAssignmentStatus(name) → status or "Hasn't been assigned"
   */
  getAssignmentStatus(name) {
    const assignment = this._findAssignment(name);
    if (!assignment) {
      return "Hasn't been assigned";
    }
    return assignment.status;
  }

  /**
   * startWorking(name)
   * - creates assignment if missing
   * - sets status "working"
   * - auto-submits after 500ms (unless reminder forces earlier submission)
   */
  startWorking(name) {
    const assignment = this._ensureAssignment(name, "released");

    assignment.status = "working";
    if (this.observer) {
      this.observer.notify(this.fullName, name, "working");
    }

    // Clear any previous timer for this assignment
    const existingTimer = this._workTimers.get(name);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }

    // After 500ms, submitAssignment
    const timerId = setTimeout(() => {
      this.submitAssignment(name);
    }, 500);

    this._workTimers.set(name, timerId);
  }

  /**
   * submitAssignment(name)
   * - marks as "submitted"
   * - notifies observer
   * - schedules grading after 500ms
   */
  submitAssignment(name) {
    const assignment = this._ensureAssignment(name, "released");

    // If already submitted or graded, do nothing
    if (
      assignment.status === "submitted" ||
      assignment.status === "Pass" ||
      assignment.status === "Fail"
    ) {
      return;
    }

    // Clear any "working" timer
    const timerId = this._workTimers.get(name);
    if (timerId) {
      clearTimeout(timerId);
      this._workTimers.delete(name);
    }

    assignment.status = "submitted";
    if (this.observer) {
      this.observer.notify(this.fullName, name, "submitted");
    }

    // After 500ms, assign random grade and update overallGrade
    setTimeout(() => {
      const grade = Math.floor(Math.random() * 101); // 0..100
      assignment.setGrade(grade);

      if (this.observer) {
        this.observer.notify(this.fullName, name, assignment.status);
      }

      this.getGrade();
    }, 500);
  }

  /**
   * Called by ClassList.sendReminder
   * - sets status to "final reminder"
   * - notifies observer
   * - forces submission (and eventual grading)
   */
  receiveReminder(assignmentName) {
    const assignment = this._ensureAssignment(assignmentName, "released");

    // Do not remind if already completed
    if (
      assignment.status === "submitted" ||
      assignment.status === "Pass" ||
      assignment.status === "Fail"
    ) {
      return;
    }

    assignment.status = "final reminder";
    if (this.observer) {
      this.observer.notify(this.fullName, assignmentName, "final reminder");
    }

    // Reminder forces submission (even if still working or not started)
    this.submitAssignment(assignmentName);
  }

  /**
   * getGrade()
   * - average of all graded assignments
   * - stores in overallGrade, returns numeric average or null
   */
  getGrade() {
    const graded = this.assignmentStatuses.filter(
      (a) => typeof a.getGradeValue() === "number"
    );
    if (graded.length === 0) {
      this.overallGrade = null;
      return null;
    }
    const sum = graded.reduce(
      (acc, a) => acc + a.getGradeValue(),
      0
    );
    const avg = sum / graded.length;
    this.overallGrade = avg;
    return avg;
  }

  /**
   * hasOutstandingAssignment(name)
   * "Outstanding" = not submitted/graded yet
   */
  hasOutstandingAssignment(name) {
    const assignment = this._findAssignment(name);
    if (!assignment) {
      // Not yet assigned to this student counts as outstanding
      return true;
    }
    return !(
      assignment.status === "submitted" ||
      assignment.status === "Pass" ||
      assignment.status === "Fail"
    );
  }

  /**
   * hasAnyOutstandingAssignment()
   * Returns true if ANY assignment is still outstanding
   */
  hasAnyOutstandingAssignment() {
    return this.assignmentStatuses.some((a) => {
      return !(
        a.status === "submitted" ||
        a.status === "Pass" ||
        a.status === "Fail"
      );
    });
  }
}

// =====================
// ClassList
// =====================
class ClassList {
  constructor(observer) {
    this.students = [];
    this.observer = observer;
  }

  /**
   * Add a student instance to the class list
   */
  addStudent(student) {
    this.students.push(student);
    console.log(`${student.fullName} has been added to the classlist.`);
  }

  /**
   * Remove a student instance from the class list
   */
  removeStudent(student) {
    this.students = this.students.filter((s) => s !== student);
  }

  /**
   * Find a student by full name; returns Student or null
   */
  findStudentByName(name) {
    return this.students.find((s) => s.fullName === name) || null;
  }

  /**
   * findOutstandingAssignments(assignmentName?)
   * - If assignmentName is provided, returns array of student names
   *   who have not completed that assignment.
   * - If no name is provided, returns array of student names
   *   who have ANY outstanding assignment.
   */
  findOutstandingAssignments(assignmentName) {
    const result = [];

    if (assignmentName) {
      for (const student of this.students) {
        if (student.hasOutstandingAssignment(assignmentName)) {
          result.push(student.fullName);
        }
      }
    } else {
      for (const student of this.students) {
        if (student.hasAnyOutstandingAssignment()) {
          result.push(student.fullName);
        }
      }
    }

    return result;
  }

  /**
   * releaseAssignmentsParallel(assignmentNames)
   * Releases each assignment to all students "in parallel"
   * using Promise.all for concurrency as required by the spec.
   */
  async releaseAssignmentsParallel(assignmentNames) {
    // One async task per assignment name
    const tasks = assignmentNames.map((assignmentName) => {
      return new Promise((resolve) => {
        // Simulate async scheduling with setTimeout
        setTimeout(() => {
          this.students.forEach((student) => {
            // Creates assignment with status "released" and notifies observer
            student.updateAssignmentStatus(assignmentName);
          });
          resolve();
        }, 0);
      });
    });

    return Promise.all(tasks);
  }

  /**
   * sendReminder(assignmentName)
   * Sends reminders to all students who have not completed this assignment.
   */
  sendReminder(assignmentName) {
    for (const student of this.students) {
      if (student.hasOutstandingAssignment(assignmentName)) {
        student.receiveReminder(assignmentName);
      }
    }
  }
}

// =====================
// Optional exports for Node testing
// =====================
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    Observer,
    Assignment,
    Student,
    ClassList,
  };
}

// Simple demo when run directly with Node (not when imported or in browser)
if (
  typeof require !== "undefined" &&
  typeof module !== "undefined" &&
  require.main === module
) {
  const observer = new Observer();
  const classList = new ClassList(observer);

  const s1 = new Student("Alice Smith", "alice@example.com", observer);
  const s2 = new Student("Bob Jones", "bob@example.com", observer);

  classList.addStudent(s1);
  classList.addStudent(s2);

  classList.releaseAssignmentsParallel(["A1", "A2"]).then(() => {
    s1.startWorking("A1");
    s2.startWorking("A2");

    // Send a reminder for A1 after 200ms
    setTimeout(() => classList.sendReminder("A1"), 200);
  });
}
